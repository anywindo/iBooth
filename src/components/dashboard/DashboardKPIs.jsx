import React from 'react';
import { Layout, Camera } from 'lucide-react';

export default function DashboardKPIs({ totalStrips, totalLikes, totalUses }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="profile-settings-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--muted)' }}>
          <Layout size={18} />
          <span style={{ fontSize: '14px', fontWeight: '600', textTransform: 'uppercase' }}>Total Templates</span>
        </div>
        <div style={{ fontSize: '32px', fontWeight: '800', color: 'var(--ink)' }}>{totalStrips}</div>
      </div>

      <div className="profile-settings-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--muted)' }}>
          <span style={{ fontSize: '18px', color: 'var(--accent)' }}>♥</span>
          <span style={{ fontSize: '14px', fontWeight: '600', textTransform: 'uppercase' }}>Total Likes</span>
        </div>
        <div style={{ fontSize: '32px', fontWeight: '800', color: 'var(--ink)' }}>{totalLikes}</div>
      </div>

      <div className="profile-settings-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--muted)' }}>
          <Camera size={18} />
          <span style={{ fontSize: '14px', fontWeight: '600', textTransform: 'uppercase' }}>Total Uses</span>
        </div>
        <div style={{ fontSize: '32px', fontWeight: '800', color: 'var(--ink)' }}>{totalUses}</div>
      </div>
    </div>
  );
}
