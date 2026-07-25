const fs = require('fs');
const path = './src/screens/ProfileScreen.jsx';
let content = fs.readFileSync(path, 'utf8');

// Replace the stats computation block
const statsRegex = /const processedStripsForStats = useMemo\(\(\) => \{[\s\S]*?\}, \[processedStripsForStats\]\);/m;
const newStats = `
  const totalStrips = creatorAnalytics?.totalTemplates || 0;
  const totalUses = creatorAnalytics?.totalUses || 0;
  const totalLikes = creatorAnalytics?.totalLikes || 0;
  const dashboardTemplates = creatorAnalytics?.templates || [];
  const dashboardTimeline = creatorAnalytics?.timeline || [];
`;
content = content.replace(statsRegex, newStats.trim());

// Replace the entire profile tab content
const profileTabRegex = /if \(activeTab === 'profile'\) \{[\s\S]*?if \(activeTab === 'strips'\) \{/m;
const newProfileTab = `
    if (activeTab === 'profile') {
      return (
        <motion.div
          key="profile"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="profile-page"
        >
          {/* Hero Section */}
          <div style={{
            marginBottom: '48px',
            borderRadius: '16px',
            border: '1px solid var(--border)',
            height: '220px',
            backgroundImage: 'url(/mainsite_bg.jpg)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            padding: '32px',
            position: 'relative',
            overflow: 'hidden'
          }}>
            <div style={{ position: 'relative', zIndex: 1 }}>
              <h1 style={{ fontSize: '32px', fontWeight: '800', margin: '0 0 6px', color: 'white', textShadow: '0 2px 8px rgba(0,0,0,0.5)' }}>
                Creator Dashboard
              </h1>
              <p style={{ margin: 0, fontSize: '16px', color: 'rgba(255,255,255,0.85)', fontWeight: '500', textShadow: '0 1px 4px rgba(0,0,0,0.5)' }}>
                Analytics and engagement for {user?.name || 'your account'}
              </p>
            </div>
          </div>

          {/* Dashboard Section */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
            <div className="profile-settings-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--muted)' }}>
                <Layout size={18} />
                <span style={{ fontSize: '14px', fontWeight: '600', textTransform: 'uppercase' }}>Total Templates</span>
              </div>
              <div style={{ fontSize: '32px', fontWeight: '800', color: 'var(--ink)' }}>{totalStrips}</div>
            </div>
            <div className="profile-settings-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--muted)' }}>
                <span style={{ fontSize: '18px', color: 'var(--accent)' }}>♥</span>
                <span style={{ fontSize: '14px', fontWeight: '600', textTransform: 'uppercase' }}>Total Likes</span>
              </div>
              <div style={{ fontSize: '32px', fontWeight: '800', color: 'var(--ink)' }}>{totalLikes}</div>
            </div>
            <div className="profile-settings-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--muted)' }}>
                <Camera size={18} />
                <span style={{ fontSize: '14px', fontWeight: '600', textTransform: 'uppercase' }}>Total Uses</span>
              </div>
              <div style={{ fontSize: '32px', fontWeight: '800', color: 'var(--ink)' }}>{totalUses}</div>
            </div>
          </div>

          <div className="profile-settings-card" style={{ marginBottom: '48px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--ink)', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BarChart2 size={18} style={{ color: 'var(--accent)' }} /> 30-Day Engagement (Uses)
            </h3>
            {dashboardTimeline.length > 0 ? (
              <div style={{ width: '100%', height: 250 }}>
                <ResponsiveContainer>
                  <AreaChart data={dashboardTimeline} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorUses" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                    <Tooltip
                      contentStyle={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      itemStyle={{ color: 'var(--ink)', fontWeight: 600 }}
                      labelStyle={{ color: 'var(--muted)', marginBottom: '4px' }}
                    />
                    <Area type="monotone" dataKey="Uses" stroke="var(--accent)" strokeWidth={3} fillOpacity={1} fill="url(#colorUses)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div style={{ height: 250, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)' }}>
                No activity data to display yet.
              </div>
            )}
          </div>

          <div className="profile-settings-card" style={{ marginBottom: '48px', overflow: 'hidden' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--ink)', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ImageIcon size={18} style={{ color: 'var(--accent)' }} /> Template Performance
            </h3>

            {dashboardTemplates.length > 0 ? (
              <div style={{ overflowX: 'auto', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: '8px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--line)', background: 'var(--bg)' }}>
                      <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase', width: '60px' }}>Preview</th>
                      <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase' }}>Name</th>
                      <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase' }}>Format</th>
                      <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase' }}>Likes</th>
                      <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase' }}>Uses</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboardTemplates.sort((a, b) => (b.usage_count || 0) - (a.usage_count || 0)).map((strip) => (
                      <tr
                        key={strip.id}
                        onClick={() => setSelectedStrip(strip)}
                        style={{ cursor: 'pointer', borderBottom: '1px solid var(--line)', transition: 'background 0.15s ease' }}
                        onMouseOver={(e) => e.currentTarget.style.background = 'var(--bg)'}
                        onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <td style={{ padding: '8px 16px' }}>
                          <div style={{ width: '40px', height: '56px', background: 'var(--bg)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--line)' }}>
                            <TemplateThumbnail template={strip} />
                          </div>
                        </td>
                        <td style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--ink)' }}>{strip.name}</td>
                        <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--muted)' }}>{strip.processedFormat}</td>
                        <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--muted)' }}>{strip.likes_count || 0}</td>
                        <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--muted)', fontWeight: 600 }}>{strip.usage_count || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)', background: 'var(--bg)', borderRadius: '8px', border: '1px solid var(--line)' }}>
                No templates to analyze yet.
              </div>
            )}
          </div>
        </motion.div>
      );
    }

    if (activeTab === 'strips') {
`;
content = content.replace(profileTabRegex, newProfileTab);
fs.writeFileSync(path, content);
console.log("Updated ProfileScreen.jsx successfully.");
