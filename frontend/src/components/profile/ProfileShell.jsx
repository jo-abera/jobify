export const PROFILE_TAB_IDS = ['career', 'resume', 'preferences', 'security'];
export const ADMIN_PROFILE_TAB_IDS = ['account', 'security'];

const TABS = [
  { id: 'career', label: 'Career Profile' },
  { id: 'resume', label: 'Resume' },
  { id: 'preferences', label: 'Job Preferences' },
  { id: 'security', label: 'Account Security' },
];

export const ADMIN_TABS = [
  { id: 'account', label: 'Account' },
  { id: 'security', label: 'Account Security' },
];

function tabClass(active) {
  return active
    ? 'border border-blue-primary/25 bg-blue-light text-blue-text font-semibold'
    : 'border border-border bg-bg-card text-text-secondary hover:bg-bg-hover hover:text-text-primary';
}

export function ProfileTabNav({ activeTab, setActiveTab, tabs = TABS }) {
  return (
    <div className="mb-8 flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => setActiveTab(tab.id)}
          className={`rounded-full px-4 py-2 text-sm transition-all ${tabClass(activeTab === tab.id)}`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function ProfileLayoutFrame({ activeTab, setActiveTab, children, tabs }) {
  return (
    <>
      <ProfileTabNav activeTab={activeTab} setActiveTab={setActiveTab} tabs={tabs} />
      {children}
    </>
  );
}