import React from 'react';
import { ImageIcon } from 'lucide-react';
import { TemplateThumbnail } from '../CatalogCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Select } from '../ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../ui/Table';

export default function DashboardTemplates({ 
  templates, 
  sortField, 
  onSortChange, 
  onSelectTemplate 
}) {
  return (
    <Card style={{ marginBottom: '32px', overflow: 'hidden' }}>
      <CardHeader>
        <div>
          <CardTitle>
            <ImageIcon size={18} style={{ color: 'var(--accent)' }} /> Template Performance
          </CardTitle>
          <CardDescription>Your top 5 templates based on selected criteria.</CardDescription>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Select
            value={sortField}
            onChange={(e) => onSortChange(e.target.value)}
          >
            <option value="usage_count">Usage</option>
            <option value="likes_count">Likes</option>
            <option value="average_rating">Rating</option>
          </Select>
        </div>
      </CardHeader>

      <CardContent>
        {templates.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead style={{ width: '60px' }}>Preview</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Format</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead>Likes</TableHead>
                <TableHead>Uses</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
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
                  <TableRow
                    key={strip.id}
                    onClick={() => onSelectTemplate(strip)}
                    interactive={true}
                  >
                    <TableCell>
                      <div style={{ width: '40px', height: '56px', background: 'var(--bg)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--line)' }}>
                        <TemplateThumbnail template={strip} />
                      </div>
                    </TableCell>
                    <TableCell style={{ fontWeight: '600', color: 'var(--ink)' }}>{strip.name}</TableCell>
                    <TableCell style={{ fontSize: '13px' }}>{strip.processedFormat}</TableCell>
                    <TableCell style={{ fontSize: '14px', color: '#fbbf24', letterSpacing: '2px' }}>
                      {rating > 0 ? '★'.repeat(rating) + '☆'.repeat(5 - rating) : <span style={{ color: 'var(--muted)', fontSize: '14px', letterSpacing: '2px' }}>{'☆'.repeat(5)}</span>}
                    </TableCell>
                    <TableCell style={{ fontSize: '13px' }}>{strip.likes_count || 0}</TableCell>
                    <TableCell style={{ fontSize: '13px', fontWeight: 600 }}>{strip.usage_count || 0}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        ) : (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--muted)', background: 'var(--bg)', borderRadius: '8px', border: '1px solid var(--line)' }}>
            No templates to analyze yet.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
