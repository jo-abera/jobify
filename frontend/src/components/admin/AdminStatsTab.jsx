import { useMemo } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { useTheme } from '../../context/ThemeContext';
import { getChartGridColor, getChartTickColor, getChartTooltipTheme } from '../../utils/chartTheme';
import ApplicationsStatusCard from './ApplicationsStatusCard';
import { AdminKpiCard, AdminChartCard } from './AdminLayout';

function countByStatus(applicationsByStatus, keys) {
  if (!applicationsByStatus?.length) return 0;
  const set = new Set(keys);
  return applicationsByStatus
    .filter((row) => set.has(row.status))
    .reduce((sum, row) => sum + row._count.status, 0);
}

export default function AdminStatsTab({ stats, loading }) {
  const { theme } = useTheme();

  const { baseOptions, horizontalOptions } = useMemo(() => {
    const tooltip = { ...getChartTooltipTheme(theme), borderWidth: 1 };
    const tick = getChartTickColor(theme);
    const grid = getChartGridColor(theme);
    const base = {
      responsive: true,
      plugins: {
        legend: { labels: { color: tick, font: { size: 12 } } },
        tooltip,
      },
      scales: {
        x: { ticks: { color: tick }, grid: { color: grid } },
        y: { ticks: { color: tick }, grid: { color: grid }, beginAtZero: true },
      },
    };
    const horizontal = {
      ...base,
      indexAxis: 'y',
      scales: {
        x: { ticks: { color: tick }, grid: { color: grid }, beginAtZero: true },
        y: { ticks: { color: tick }, grid: { color: grid } },
      },
    };
    return { baseOptions: base, horizontalOptions: horizontal };
  }, [theme]);

  if (loading) {
    return (
      <div className="admin-stats-skeleton grid gap-4">
        <div className="h-28 animate-pulse rounded-2xl bg-bg-secondary" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-bg-secondary" />
          ))}
        </div>
      </div>
    );
  }
  if (!stats) return null;

  const appliedCount = countByStatus(stats.applicationsByStatus, ['applied']);
  const interviewingCount = countByStatus(stats.applicationsByStatus, ['interview', 'interviewing']);
  const offeredCount = countByStatus(stats.applicationsByStatus, ['offer', 'offered']);

  const jobsBarData = {
    labels: stats.jobsPerDay?.map((d) => d.date) ?? [],
    datasets: [
      {
        label: 'New listings',
        data: stats.jobsPerDay?.map((d) => d.count) ?? [],
        backgroundColor: '#076682',
        borderRadius: 8,
        borderSkipped: false,
      },
    ],
  };

  const usersLineData = {
    labels: stats.usersPerDay?.map((d) => d.date) ?? [],
    datasets: [
      {
        label: 'Sign-ups',
        data: stats.usersPerDay?.map((d) => d.count) ?? [],
        borderColor: '#5eb8c9',
        backgroundColor: 'rgba(94,184,201,0.15)',
        borderWidth: 2,
        pointBackgroundColor: '#5eb8c9',
        pointRadius: 4,
        tension: 0.35,
        fill: true,
      },
    ],
  };

  const topJobsData = stats.topJobs?.length
    ? {
        labels: stats.topJobs.map((j) =>
          j.label.length > 28 ? `${j.label.substring(0, 28)}…` : j.label
        ),
        datasets: [
          {
            label: 'Times saved',
            data: stats.topJobs.map((j) => j.count),
            backgroundColor: '#0a849e',
            borderRadius: 8,
            borderSkipped: false,
          },
        ],
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <AdminKpiCard
          highlight
          label="Total jobs"
          value={stats.totalJobs}
          hint={`+${stats.recentJobs ?? 0} this week`}
        />
        <AdminKpiCard label="Applicants" value={stats.totalUsers} hint="Registered accounts" />
        <AdminKpiCard
          label="Tracked applications"
          value={stats.totalApplications}
          hint={`${appliedCount} applied · ${interviewingCount} interviewing`}
        />
        <AdminKpiCard
          label="Offers / rejected"
          value={`${offeredCount} / ${countByStatus(stats.applicationsByStatus, ['rejected'])}`}
          hint={`${stats.bannedUsers ?? 0} banned users`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <AdminChartCard
          className="xl:col-span-7"
          title="New jobs"
          subtitle="Last 7 days by posting date"
        >
          <Bar data={jobsBarData} options={baseOptions} />
        </AdminChartCard>

        <div className="xl:col-span-5">
          <ApplicationsStatusCard applicationsByStatus={stats.applicationsByStatus} />
        </div>

        <AdminChartCard
          className="xl:col-span-5"
          title="New users"
          subtitle="Daily registrations"
        >
          <Line data={usersLineData} options={baseOptions} />
        </AdminChartCard>

        {topJobsData ? (
          <AdminChartCard
            className="xl:col-span-7"
            title="Most saved listings"
            subtitle="What job seekers bookmark most"
          >
            <Bar data={topJobsData} options={horizontalOptions} />
          </AdminChartCard>
        ) : (
          <AdminChartCard
            className="xl:col-span-7"
            title="Most saved listings"
            subtitle="No saves yet"
          >
            <p className="text-sm text-text-muted">Saves will appear here once users use the tracker.</p>
          </AdminChartCard>
        )}
      </div>
    </div>
  );
}