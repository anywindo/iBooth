import React from 'react';
import { BarChart2 } from 'lucide-react';
import { ResponsiveContainer, AreaChart, CartesianGrid, XAxis, YAxis, Tooltip, Area } from 'recharts';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';

export default function DashboardChart({ timeline }) {
  return (
    <Card style={{ display: 'flex', flexDirection: 'column' }}>
      <CardHeader>
        <CardTitle>
          <BarChart2 size={18} style={{ color: 'var(--accent)' }} /> 30-Day Engagement (Uses)
        </CardTitle>
      </CardHeader>
      
      <CardContent style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {timeline && timeline.length > 0 ? (
          <div style={{ width: '100%', flex: 1, minHeight: '250px' }}>
            <ResponsiveContainer>
              <AreaChart data={timeline} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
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
          <div style={{ flex: 1, minHeight: '250px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)' }}>
            No activity data to display yet.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
