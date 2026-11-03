<?php

namespace SeoSentry\Services;

if (!defined('ABSPATH')) {
    exit;
}

use SeoSentry\Models\Target;
use SeoSentry\Services\CheckEngine\XRobotsTag;

/**
 * The SEO state of the site now, read from the latest snapshot of each
 * monitored page and site-wide check.
 *
 * Change detection shows nothing until something changes, so a new user would
 * see an empty dashboard for days. This shows problems that already exist
 * from the first check: a noindex front page, a robots.txt that blocks all
 * crawlers, no sitemap.
 */
class HealthCheck
{
    public const OK = 'ok';

    public const WARNING = 'warning';

    public const PROBLEM = 'problem';

    /** Not checked yet. */
    public const PENDING = 'pending';

    /**
     * @return array<int, array{key: string, status: string, value: int|null}>
     */
    public static function items()
    {
        $latest = self::latestSnapshots();
        $system = [];
        $pages  = [];
        $front  = null;
        $home   = untrailingslashit(home_url('/'));

        foreach ($latest as $row) {
            if ($row['type'] !== Target::TYPE_PAGE) {
                $system[$row['type']] = $row;

                continue;
            }

            $pages[] = $row;
            if (untrailingslashit((string) $row['url']) === $home) {
                $front = $row;
            }
        }

        return [
            self::searchVisibility($system[Target::TYPE_SITE_SETTINGS] ?? null),
            self::robots($system[Target::TYPE_ROBOTS] ?? null),
            self::sitemap($system[Target::TYPE_SITEMAP] ?? null),
            ...self::frontPage($front),
            self::pageCount('noindex_pages', $pages, self::isNoindex(...)),
            self::pageCount('failed_pages', $pages, static fn (array $row) => !self::isReachable($row)),
        ];
    }

    private static function searchVisibility($row)
    {
        if (!$row || $row['fetch_error']) {
            return self::item('search_visibility', self::PENDING);
        }

        return self::item('search_visibility', empty($row['fields']['blog_public']) ? self::PROBLEM : self::OK);
    }

    private static function robots($row)
    {
        if (!$row) {
            return self::item('robots', self::PENDING);
        }

        if ($row['fetch_error'] || empty($row['fields']['reachable'])) {
            return self::item('robots', self::WARNING);
        }

        return self::item('robots', empty($row['fields']['blocks_all']) ? self::OK : self::PROBLEM);
    }

    private static function sitemap($row)
    {
        if (!$row) {
            return self::item('sitemap', self::PENDING);
        }

        $fields = $row['fields'];
        if ($row['fetch_error'] || empty($fields['reachable']) || empty($fields['valid'])) {
            return self::item('sitemap', self::WARNING);
        }

        return self::item('sitemap', self::OK, (int) ($fields['url_count'] ?? 0));
    }

    private static function frontPage($row)
    {
        $keys = ['front_page', 'front_title', 'front_description'];

        if (!$row) {
            return array_map(static fn ($key) => self::item($key, self::PENDING), $keys);
        }

        if (!self::isReachable($row)) {
            // The title and description of an error page say nothing.
            return [self::item('front_page_failed', self::PROBLEM, $row['http_status'])];
        }

        $fields = $row['fields'];

        return [
            self::item('front_page', self::isNoindex($row) ? self::PROBLEM : self::OK),
            self::item('front_title', trim((string) ($fields['title'] ?? '')) === '' ? self::WARNING : self::OK),
            self::item(
                'front_description',
                trim((string) ($fields['meta_description'] ?? '')) === '' ? self::WARNING : self::OK
            ),
        ];
    }

    /** How many monitored pages match $test, as a problem when any do. */
    private static function pageCount($key, array $pages, callable $test)
    {
        if ($pages === []) {
            return self::item($key, self::PENDING);
        }

        $count = \count(array_filter($pages, $test));

        return self::item($key, $count > 0 ? self::PROBLEM : self::OK, $count);
    }

    private static function isReachable(array $row)
    {
        $status = $row['http_status'];

        return !$row['fetch_error'] && $status !== null && $status >= 200 && $status < 300;
    }

    private static function isNoindex(array $row)
    {
        $metaRobots = explode(',', strtolower((string) ($row['fields']['meta_robots'] ?? '')));

        return \in_array('noindex', array_map(trim(...), $metaRobots), true)
            || XRobotsTag::blocksIndexing((array) ($row['fields']['x_robots_tag'] ?? []));
    }

    private static function item($key, $status, $value = null)
    {
        return ['key' => $key, 'status' => $status, 'value' => $value === null ? null : (int) $value];
    }

    /**
     * The latest snapshot of every active target, in one query and without
     * the stored HTML.
     */
    private static function latestSnapshots()
    {
        $targets   = Db::table('targets');
        $snapshots = Db::table('snapshots');

        $rows = Db::results(
            "SELECT t.type, t.url, s.fields, s.http_status, s.fetch_error FROM `{$targets}` t"
            . " JOIN `{$snapshots}` s ON s.id = (SELECT MAX(id) FROM `{$snapshots}` WHERE target_id = t.id)"
            . ' WHERE t.is_active = %d',
            [1]
        );

        return array_map(
            static fn (array $row) => [
                'type'        => (string) $row['type'],
                'url'         => (string) $row['url'],
                'fields'      => json_decode((string) $row['fields'], true) ?: [],
                'http_status' => $row['http_status'] === null ? null : (int) $row['http_status'],
                'fetch_error' => (string) $row['fetch_error'] !== '',
            ],
            $rows
        );
    }
}
