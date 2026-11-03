import {
  CheckCircleFilled,
  ClockCircleOutlined,
  CloseCircleFilled,
  ExclamationCircleFilled
} from '@ant-design/icons'
import { Button } from 'antd'
import { useNavigate } from 'react-router'
import classNames from '@common/helpers/classNames'
import { __, sprintf } from '@common/helpers/i18nWrap'
import config from '@config/config'
import { palette } from '@config/theme'
import type { HealthItem, HealthStatus } from '@/api/types'
import type { ReactNode } from 'react'

const READING_SETTINGS_URL = config.AJAX_URL.replace(/admin-ajax\.php$/, 'options-reading.php')

const ICON: Record<HealthStatus, ReactNode> = {
  ok: <CheckCircleFilled style={{ color: palette.success }} />,
  warning: <ExclamationCircleFilled style={{ color: palette.warning }} />,
  problem: <CloseCircleFilled style={{ color: palette.critical }} />,
  pending: <ClockCircleOutlined style={{ color: palette.inkFaint }} />
}

type Fix = { label: string; to: string } | { href: string; label: string }

interface Line {
  subject: string
  text: string
  /** Shown only when the item has a problem or a warning. */
  fix?: Fix
}

/** "%d" text in the singular or the plural form. */
const counted = (count: number, one: string, many: string) =>
  sprintf(count === 1 ? one : many, count)

const PAGES_FIX: Fix = { label: __('Examine the pages'), to: '/pages' }
const SITE_FIX: Fix = { label: __('Examine site checks'), to: '/site' }

/** The text of one line. Each item has a subject, and a message for its status. */
function describe({ key, status, value }: HealthItem): Line | null {
  const count = value ?? 0
  const ok = status === 'ok'

  switch (key) {
    case 'search_visibility':
      return {
        subject: __('Search engine visibility'),
        text: ok
          ? __('Search engines can index your site.')
          : __('The WordPress setting "Discourage search engines from indexing this site" is on.'),
        fix: { href: READING_SETTINGS_URL, label: __('Open Reading settings') }
      }
    case 'robots':
      return {
        subject: __('robots.txt'),
        text: ok
          ? __('Search engines can crawl your site.')
          : status === 'problem'
            ? __('Your robots.txt blocks all search engines from your site.')
            : __('SEO Sentry could not read your robots.txt.'),
        fix: SITE_FIX
      }
    case 'sitemap':
      return {
        subject: __('XML sitemap'),
        text: ok
          ? counted(count, __('Found, with %d URL.'), __('Found, with %d URLs.'))
          : __('SEO Sentry did not find a valid XML sitemap.'),
        fix: SITE_FIX
      }
    case 'front_page':
      return {
        subject: __('Front page'),
        text: ok
          ? __('Search engines can index your front page.')
          : __('Your front page tells search engines not to index it (noindex).'),
        fix: PAGES_FIX
      }
    case 'front_page_failed':
      return {
        subject: __('Front page'),
        text: value
          ? sprintf(__('Your front page sent HTTP %d.'), value)
          : __('SEO Sentry could not open your front page.'),
        fix: PAGES_FIX
      }
    case 'front_title':
      return {
        subject: __('Front page title'),
        text: ok ? __('Your front page has a title.') : __('Your front page has no title.')
      }
    case 'front_description':
      return {
        subject: __('Front page meta description'),
        text: ok
          ? __('Your front page has a meta description.')
          : __(
              'Your front page has no meta description. Search engines then select a text from the page.'
            )
      }
    case 'noindex_pages':
      return {
        subject: __('Noindex pages'),
        text: ok
          ? __('No monitored page tells search engines not to index it.')
          : counted(
              count,
              __('%d monitored page tells search engines not to index it.'),
              __('%d monitored pages tell search engines not to index them.')
            ),
        fix: PAGES_FIX
      }
    case 'failed_pages':
      return {
        subject: __('Page errors'),
        text: ok
          ? __('All monitored pages opened correctly.')
          : counted(
              count,
              __('%d monitored page did not open correctly.'),
              __('%d monitored pages did not open correctly.')
            ),
        fix: PAGES_FIX
      }
    default:
      return null
  }
}

interface Props {
  items: HealthItem[]
  isRunning: boolean
}

/**
 * The SEO state of the site now. Change detection shows nothing until
 * something changes, so this is what a new user sees on the first day.
 */
export default function HealthCheck({ items, isRunning }: Props) {
  const navigate = useNavigate()

  if (items.every(item => item.status === 'pending')) {
    return (
      <p className="py-2 text-sm" style={{ color: palette.inkMuted }}>
        {isRunning
          ? __('SEO Sentry is checking your site. The result shows here in about 1 minute.')
          : __('Click "Check now" to see the result.')}
      </p>
    )
  }

  return (
    <ul className="-mx-4 -my-2 flex list-none flex-col p-0">
      {items.map((item, index) => {
        const line = describe(item)
        if (!line) return null
        const fix = item.status === 'ok' || item.status === 'pending' ? undefined : line.fix

        return (
          <li
            key={item.key}
            className={classNames(
              'flex items-start gap-3 border-0 border-solid px-4 py-2.5',
              index > 0 && 'border-t'
            )}
            style={{ borderColor: palette.lineSoft }}
          >
            <span className="shrink-0 pt-0.5 text-base leading-none">{ICON[item.status]}</span>
            <span className="min-w-0 flex-1 text-sm">
              <span className="block font-medium" style={{ color: palette.ink }}>
                {line.subject}
              </span>
              <span className="block text-xs" style={{ color: palette.inkMuted }}>
                {item.status === 'pending' ? __('Not checked yet.') : line.text}
              </span>
            </span>
            {fix && (
              <Button
                className="shrink-0"
                href={'href' in fix ? fix.href : undefined}
                size="small"
                type="link"
                onClick={'to' in fix ? () => navigate(fix.to) : undefined}
              >
                {fix.label}
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
