import {
  CheckCircleFilled,
  ReloadOutlined,
  RightOutlined,
  SafetyCertificateOutlined
} from '@ant-design/icons'
import { useEffect, useRef, useState } from 'react'
import { Alert, App, Button, Card, ConfigProvider, Popconfirm, Segmented, Tooltip } from 'antd'
import { useNavigate } from 'react-router'
import classNames from '@common/helpers/classNames'
import { __, sprintf } from '@common/helpers/i18nWrap'
import {
  useArmBaseline,
  useCheckNow,
  useDashboardSummary,
  useDisarmBaseline,
  useFindings,
  useRunStatus
} from '@/api/queries'
import { changeLabel, eventLabel } from '@components/changeLabels'
import PageHeader from '@components/PageHeader'
import SeverityStrip from '@components/SeverityStrip'
import ChangesChart, { CHART_SEVERITIES } from './ChangesChart'
import CrawlerActivity from './CrawlerActivity'
import HealthCheck from './HealthCheck'
import ProductTour from './ProductTour'
import { type DashboardRange, RANGES } from './dashboardRange'
import TypeBreakdown from './TypeBreakdown'
import When from '@components/When'
import { palette } from '@config/theme'
import { useFlightLogStore } from '@/store/flightLogStore'
import type { Severity } from '@/api/types'
import type { ReactNode } from 'react'

const SEVERITY_TONE: Record<Severity, string> = {
  critical: palette.critical,
  info: palette.info,
  warning: palette.warning
}

const RANGE_OPTIONS = (Object.keys(RANGES) as DashboardRange[]).map(value => ({
  value,
  label: RANGES[value].label
}))

/** Selected option as a filled primary pill, scoped to this switch only. */
const RANGE_SWITCH_THEME = {
  components: {
    Segmented: {
      trackBg: palette.surface,
      itemSelectedBg: palette.primary,
      itemSelectedColor: '#fff',
      itemColor: palette.inkMuted
    }
  }
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const [range, setRange] = useState<DashboardRange>('30d')
  const { message } = App.useApp()
  const showOnly = useFlightLogStore(state => state.showOnly)

  const { data: summary } = useDashboardSummary()
  const { data: run } = useRunStatus()
  // Only the short "needs attention" list; the strip uses server-side counts so
  // it stays correct past one page of findings.
  const { data: recent } = useFindings({ status: ['open'], per_page: 6 })

  const checkNow = useCheckNow()
  const armBaseline = useArmBaseline()
  const disarmBaseline = useDisarmBaseline()

  const counts = summary?.open_counts ?? { critical: 0, warning: 0, info: 0 }
  const items = recent?.items ?? []
  const events = summary?.recent_events ?? []
  const isRunning = run?.status === 'running' || checkNow.isPending
  const isImpaired = Boolean(summary?.impaired) || run?.status === 'impaired'

  const openSeverity = (severity: Severity) => {
    showOnly([severity])
    navigate('/log')
  }

  const runCheck = () => {
    checkNow.mutate(undefined, {
      onSuccess: () => message.success(__('The check is complete.')),
      onError: error => message.error(error.message)
    })
  }

  // The first scheduled check is 5 minutes after activation, and only when the
  // site gets a visit. Check at once, so the health check has a result the
  // first time someone opens SEO Sentry.
  const startedFirstCheck = useRef(false)
  const neverChecked = summary !== undefined && !summary.last_run && run !== undefined
  useEffect(() => {
    if (neverChecked && !isRunning && !startedFirstCheck.current) {
      startedFirstCheck.current = true
      runCheck()
    }
  })

  const arm = () => {
    armBaseline.mutate(undefined, {
      onSuccess: data =>
        message.success(
          sprintf(
            __(
              'SEO Sentry saved a snapshot of %d pages. Make your updates, then check the pages again.'
            ),
            data.targets
          )
        ),
      onError: error => message.error(error.message)
    })
  }

  return (
    <>
      <ProductTour ready={summary !== undefined} />
      <PageHeader
        actions={
          <>
            {summary?.baseline ? (
              <Popconfirm
                cancelText={__('Keep snapshot')}
                okText={__('Delete')}
                title={__('Delete the saved snapshot?')}
                onConfirm={() => disarmBaseline.mutate()}
              >
                <Button data-tour="snapshot" loading={disarmBaseline.isPending}>
                  {__('Delete snapshot')}
                </Button>
              </Popconfirm>
            ) : (
              <Tooltip
                title={__(
                  'Saves a snapshot of all monitored pages now. Use this immediately before you update a theme, a plugin or content. The next check compares the pages with this snapshot, not with the last check. Then you can see what the update changed. The snapshot expires automatically after 24 hours.'
                )}
              >
                <Button
                  data-tour="snapshot"
                  icon={<SafetyCertificateOutlined />}
                  loading={armBaseline.isPending}
                  onClick={arm}
                >
                  {__('Save snapshot')}
                </Button>
              </Tooltip>
            )}
            <Tooltip
              title={__(
                'Starts all checks now. You do not have to wait for the next scheduled check.'
              )}
            >
              <Button
                data-tour="check-now"
                icon={<ReloadOutlined />}
                loading={isRunning}
                type="primary"
                onClick={runCheck}
              >
                {__('Check now')}
              </Button>
            </Tooltip>
          </>
        }
        filters={
          <ConfigProvider theme={RANGE_SWITCH_THEME}>
            <Segmented<DashboardRange>
              aria-label={__('Time range')}
              className="border border-solid"
              options={RANGE_OPTIONS}
              style={{ borderColor: palette.line }}
              value={range}
              onChange={setRange}
            />
          </ConfigProvider>
        }
        title={__('Dashboard')}
      />

      {/* Spacing lives on this column: margin utilities on antd roots lose to
          its cssinjs reset at high hash priority. */}
      <div className="flex flex-col gap-4">
        {isImpaired && (
          <Alert
            showIcon
            description={
              summary?.impaired?.reason ??
              __(
                'SEO Sentry could not get your pages during the last check. SEO Sentry cannot say that your pages are OK.'
              )
            }
            message={__('Monitoring impaired')}
            type="warning"
          />
        )}

        {summary?.baseline && (
          <Alert
            showIcon
            description={__(
              'The next check compares the pages with this snapshot, not with the last check. Then you can easily see the problems that your updates cause. The snapshot expires automatically after 24 hours.'
            )}
            message={__('Snapshot saved. You can make your updates now.')}
            type="info"
          />
        )}

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-5">
          <div className="flex flex-col gap-4 lg:col-span-3">
            <SeverityStrip counts={counts} onSelect={openSeverity} />
            <Card data-tour="health" title={__('SEO health check')}>
              <HealthCheck isRunning={isRunning} items={summary?.health ?? []} />
            </Card>
            <Card
              extra={
                <div className="flex items-center gap-4">
                  {CHART_SEVERITIES.map(({ label, tone }) => (
                    <span
                      key={label}
                      className="flex items-center gap-1.5 text-xs"
                      style={{ color: palette.inkMuted }}
                    >
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: tone }} />
                      {label}
                    </span>
                  ))}
                </div>
              }
              title={RANGES[range].changesTitle}
            >
              <ChangesChart range={range} />
            </Card>

            <Card
              extra={
                items.length > 0 ? (
                  <Button size="small" type="link" onClick={() => navigate('/log')}>
                    {__('View all')}
                  </Button>
                ) : null
              }
              title={__('Needs your attention')}
            >
              {items.length === 0 ? (
                <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
                  <CheckCircleFilled style={{ color: palette.success, fontSize: 22 }} />
                  <p className="m-0 mt-2 text-sm font-medium" style={{ color: palette.ink }}>
                    {__('There are no unexpected changes.')}
                  </p>
                  <p className="m-0 max-w-xs text-xs" style={{ color: palette.inkMuted }}>
                    {__('SEO Sentry will tell you immediately when something changes.')}
                  </p>
                </div>
              ) : (
                // Rows are full-bleed against the card padding so the hover band
                // and the dividers reach its edges the way a table's would.
                <ul className="-mx-4 -my-2 flex list-none flex-col p-0">
                  {items.map((finding, index) => (
                    <li key={finding.id}>
                      <button
                        className={classNames(
                          'scm-hover group flex w-full cursor-pointer items-center gap-3 border-0 border-solid bg-transparent px-4 py-2.5 text-left transition-colors',
                          index > 0 && 'border-t'
                        )}
                        style={{ borderColor: palette.lineSoft }}
                        type="button"
                        onClick={() => navigate('/log')}
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: SEVERITY_TONE[finding.severity] }}
                        />
                        <span className="min-w-0 flex-1">
                          <span
                            className="block truncate text-sm font-medium"
                            style={{ color: palette.ink }}
                          >
                            {changeLabel(finding.change_type)}
                          </span>
                          <span
                            className="block truncate text-xs"
                            style={{ color: palette.inkMuted }}
                          >
                            {finding.target_label ?? finding.target_url ?? __('Site-wide')}
                          </span>
                        </span>
                        <When className="hidden shrink-0 sm:block" value={finding.created_at} />
                        <RightOutlined
                          className="shrink-0 text-xs opacity-0 transition-opacity group-hover:opacity-100"
                          style={{ color: palette.inkFaint }}
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="flex flex-col gap-4 lg:col-span-2">
            <Card title={__('Monitoring status')}>
              <dl className="m-0 flex flex-col gap-2.5 text-sm">
                <Row label={__('Monitored pages')} value={String(summary?.active_targets ?? 0)} />
                <Row
                  label={__('Last check')}
                  value={<When fallback={__('never')} value={summary?.last_run?.finished_at} />}
                />
                <Row
                  label={__('Next check')}
                  value={
                    summary?.frequency === 'off' ? (
                      __('scheduled checks are off')
                    ) : (
                      <When fallback={__('not scheduled')} value={summary?.next_run_at} />
                    )
                  }
                />
                <Row
                  label={__('Last check status')}
                  tone={isImpaired ? palette.warning : undefined}
                  value={summary?.last_run?.status ?? __('no check yet')}
                />
              </dl>
            </Card>

            <Card title={RANGES[range].typesTitle}>
              <TypeBreakdown range={range} />
            </Card>

            {/* Always shown: the full table on Site Checks lists every known
                crawler and its robots.txt rule, even before the first visit. */}
            <Card
              extra={
                <Button size="small" type="link" onClick={() => navigate('/site')}>
                  {__('View all')}
                </Button>
              }
              title={__('AI crawler visits')}
            >
              <CrawlerActivity />
            </Card>

            <Card title={__('Recent site events')}>
              {events.length === 0 ? (
                <p className="m-0 py-2 text-xs" style={{ color: palette.inkMuted }}>
                  {__('There are no recent site events.')}
                </p>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                  {events.slice(0, 5).map(event => (
                    <li key={event.id} className="flex items-baseline gap-2.5 text-sm">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ background: palette.inkFaint }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium" style={{ color: palette.ink }}>
                          {eventLabel(event.type)}
                        </span>{' '}
                        <span className="break-words text-xs" style={{ color: palette.inkMuted }}>
                          {event.subject}
                        </span>
                      </span>
                      <When className="shrink-0" value={event.at} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      </div>
    </>
  )
}

function Row({ label, value, tone }: { label: string; tone?: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="m-0 shrink-0" style={{ color: palette.inkMuted }}>
        {label}
      </dt>
      <dd className="m-0 truncate font-medium" style={{ color: tone ?? palette.ink }}>
        {value}
      </dd>
    </div>
  )
}
