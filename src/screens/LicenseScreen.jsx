import React, { useMemo } from 'react';
import LegalMarkdown from '../components/LegalMarkdown';
import { useTranslation } from 'react-i18next';
import LegalPageLayout from '../components/LegalPageLayout';
import licenseText from '../../LICENSE?raw';
import licenseNoticeEn from '../assets/legal/license.md?raw';
import licenseNoticeId from '../assets/legal/license.id.md?raw';

function parseLicenseBlocks(raw) {
  const blocks = raw
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    const singleLine = block.replace(/\s+/g, ' ').trim();

    if (index === 0) {
      const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
      return { type: 'title', title: lines[0], subtitle: lines.slice(1).join(' ') };
    }

    if (/^(Preamble|TERMS AND CONDITIONS|END OF TERMS AND CONDITIONS)$/i.test(singleLine)) {
      return { type: 'section', text: singleLine };
    }

    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
    if (lines.length > 1 && /^\d+\.\s+/.test(lines[0])) {
      return {
        type: 'clauseWithBody',
        heading: lines[0],
        body: lines.slice(1).join(' '),
      };
    }

    if (/^\d+\.\s+/.test(singleLine)) {
      return { type: 'clause', text: singleLine };
    }

    return { type: 'paragraph', text: singleLine };
  });
}

export default function LicenseScreen() {
  const { i18n } = useTranslation();
  const blocks = useMemo(() => parseLicenseBlocks(licenseText), []);
  const notice = i18n.language === 'id' ? licenseNoticeId : licenseNoticeEn;

  return (
    <LegalPageLayout>
      <LegalMarkdown>{notice}</LegalMarkdown>
      {blocks.map((block, idx) => {
        if (block.type === 'title') {
          return (
            <React.Fragment key={idx}>
              <h2>{block.title}</h2>
              {block.subtitle && (
                <p>
                  <strong>{block.subtitle}</strong>
                </p>
              )}
            </React.Fragment>
          );
        }
        if (block.type === 'section') {
          return <h2 key={idx}>{block.text}</h2>;
        }
        if (block.type === 'clause') {
          return <h2 key={idx}>{block.text}</h2>;
        }
        if (block.type === 'clauseWithBody') {
          return (
            <React.Fragment key={idx}>
              <h2>{block.heading}</h2>
              <p>{block.body}</p>
            </React.Fragment>
          );
        }
        return <p key={idx}>{block.text}</p>;
      })}
    </LegalPageLayout>
  );
}
