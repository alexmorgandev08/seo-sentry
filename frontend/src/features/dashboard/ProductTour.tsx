import { Button, Tour } from 'antd'
import { useEffect, useState } from 'react'
import { __, sprintf } from '@common/helpers/i18nWrap'
import config from '@config/config'
import { palette } from '@config/theme'
import { useTourStore } from '@/store/tourStore'
import type { TourProps } from 'antd'

interface Stop {
  /** The `data-tour` value of the element to point at. None: centre of the screen. */
  target?: string
  title: string
  description: string
}

const STOPS: Stop[] = [
  {
    title: __('Welcome to SEO Sentry'),
    description: __(
      'SEO Sentry checks your pages and tells you when an important SEO element changes. This tour shows each part of SEO Sentry. It takes 1 minute.'
    )
  },
  {
    target: 'severity',
    title: __('Open changes'),
    description: __(
      'The number of changes that need your attention, by severity. Click a number to see those changes.'
    )
  },
  {
    target: 'health',
    title: __('SEO health check'),
    description: __(
      'Shows the SEO problems that your site has now, for example a noindex page or a missing XML sitemap.'
    )
  },
  {
    target: 'check-now',
    title: __('Check now'),
    description: __(
      'Starts all checks immediately. You do not have to wait for the next scheduled check.'
    )
  },
  {
    target: 'snapshot',
    title: __('Save snapshot'),
    description: __(
      'Click this before you update a theme, a plugin or WordPress. The next check then shows all that the update changed.'
    )
  },
  {
    target: 'nav-pages',
    title: __('Monitored Pages'),
    description: __(
      'Add the pages that SEO Sentry must monitor. You can also pause or remove pages.'
    )
  },
  {
    target: 'nav-log',
    title: __('Change History'),
    description: __(
      'All the changes that SEO Sentry found. Open a change to see the value before and after the change, and what to do.'
    )
  },
  {
    target: 'nav-site',
    title: __('Site Checks'),
    description: __(
      'Checks for the full site: robots.txt, the XML sitemap, the WordPress indexing setting and AI crawler visits.'
    )
  },
  {
    target: 'nav-integrations',
    title: __('Integrations'),
    description: config.IS_PRO
      ? __('Send changes to your own tools with webhooks.')
      : __('Send changes to your own tools with webhooks. This is a SEO Sentry Pro feature.')
  },
  {
    target: 'nav-settings',
    title: __('Settings'),
    description: __(
      'Set how frequently SEO Sentry checks your pages, who gets email alerts, and how long SEO Sentry keeps the history.'
    )
  },
  {
    target: 'tour-button',
    title: __('See this tour again'),
    description: __('Click here to start this tour again at any time.')
  }
]

const targetOf = (name: string) => document.querySelector<HTMLElement>(`[data-tour="${name}"]`)

interface Props {
  /** True when the dashboard cards are on the screen. */
  ready: boolean
}

/**
 * A step-by-step tour of the dashboard and each screen in the menu. The user
 * starts it, and can skip it at any step.
 */
export default function ProductTour({ ready }: Props) {
  const { open, close } = useTourStore()
  const [steps, setSteps] = useState<NonNullable<TourProps['steps']>>([])
  const [current, setCurrent] = useState(0)

  // Back to the first step, so the next tour starts at the beginning.
  const finish = () => {
    setCurrent(0)
    close()
  }

  // Built after the cards are on the screen, so the tour can also start from
  // another screen. A part that is not shown is left out, not pointed at.
  useEffect(() => {
    if (!open || !ready) return

    setSteps(
      STOPS.filter(stop => !stop.target || targetOf(stop.target)).map(({ target, ...stop }) => ({
        ...stop,
        target: target ? () => targetOf(target) as HTMLElement : null
      }))
    )
  }, [open, ready])

  return (
    <Tour
      current={current}
      indicatorsRender={(current, total) => (
        <span className="flex items-center gap-2">
          <span className="text-xs" style={{ color: palette.inkMuted }}>
            {sprintf(__('%1$d of %2$d'), current + 1, total)}
          </span>
          {current < total - 1 && (
            <Button size="small" type="link" onClick={finish}>
              {__('Skip')}
            </Button>
          )}
        </span>
      )}
      open={open && ready && steps.length > 0}
      steps={steps}
      zIndex={100000}
      onChange={setCurrent}
      onClose={finish}
      onFinish={finish}
    />
  )
}
