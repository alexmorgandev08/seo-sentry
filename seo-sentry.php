<?php
/**
 * Plugin Name:       SEO Sentry
 * Description:       Alerts you when a page goes noindex or its title, meta, canonical or schema changes — and explains what it means in plain English.
 * Version:     1.2.3
 * Author:            mazharul78
 * Author URI:        https://profiles.wordpress.org/mazharul78/
 * Text Domain:       seo-sentry
 * Requires PHP:      8.2
 * Requires at least: 5.9
 * Domain Path:       /languages
 * License:           GPL-2.0-or-later
 */
if (!defined('ABSPATH')) {
    exit;
}

require_once plugin_dir_path(__FILE__) . 'backend/bootstrap.php';
