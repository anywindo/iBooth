import React from 'react';
import { ImageIcon } from 'lucide-react';
import { TemplateThumbnail } from '../../screens/CatalogScreen';

export default function DashboardTemplates({ 
  templates, 
  sortField, 
  onSortChange, 
  onSelectTemplate 
}) {
  return (
    <div className="profile-settings-card" style={{ marginBottom: '48px', overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--ink)', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ImageIcon size={18} style={{ color: 'var(--accent)' }} /> Template Performance
          </h3>
          <p style={{ fontSize: '14px', color: 'var(--muted)', margin: 0 }}>Your top 5 templates based on selected criteria.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <select
            value={sortField}
            onChange={(e) => onSortChange(e.target.value)}
            style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)', fontSize: '13px' }}
          >
            <option value="usage_count">Usage</option>
            <option value="likes_count">Likes</option>
            <option value="average_rating">Rating</option>
          </select>
        </div>
      </div>

      {templates.length > 0 ? (
        <div style={{ overflowX: 'auto', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: '8px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--line)', background: 'var(--bg)' }}>
                <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase', width: '60px' }}>Preview</th>
                <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase' }}>Name</th>
                <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase' }}>Format</th>
                <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase' }}>Rating</th>
                <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase' }}>Likes</th>
                <th style={{ padding: '12px 16px', fontWeight: '600', color: 'var(--muted)', fontSize: '12px', textTransform: 'uppercase' }}>Uses</th>
              </tr>
            </thead>
            <tbody>
              {templates.sort((a, b) => {
                let fieldA = 0;
                let fieldB = 0;
                if (sortField === 'usage_count') {
                  fieldA = a.usage_count || 0;
                  fieldB = b.usage_count || 0;
                } else if (sortField === 'average_rating') {
                  fieldA = Number(a.average_rating) || 0;
                  fieldB = Number(b.average_rating) || 0;
                } else {
                  fieldA = a.likes_count || 0;
                  fieldB = b.likes_count || 0;
                }
                return fieldB - fieldA;
              }).slice(0, 5).map((strip) => {
                const rating = strip.average_rating ? Math.round(Number(strip.average_rating)) : 0;

                return (
                  <tr
                    key={strip.id}
                    onClick={() => onSelectTemplate(strip)}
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
                    <td style={{ padding: '12px 16px', fontSize: '14px', color: '#fbbf24', letterSpacing: '2px' }}>
                      {rating > 0 ? '★'.repeat(rating) + '☆'.repeat(5 - rating) : <span style={{ color: 'var(--muted)', fontSize: '14px', letterSpacing: '2px' }}>{'☆'.repeat(5)}</span>}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--muted)' }}>{strip.likes_count || 0}</td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--muted)', fontWeight: 600 }}>{strip.usage_count || 0}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)', background: 'var(--bg)', borderRadius: '8px', border: '1px solid var(--line)' }}>
          No templates to analyze yet.
        </div>
      )}
    </div>
  );
}
