import React from 'react';
import ReactMarkdown from 'react-markdown';
import { useTranslation } from 'react-i18next';
import LegalPageLayout from '../components/LegalPageLayout';
import securityContentEn from '../assets/legal/security.md?raw';
import securityContentId from '../assets/legal/security.id.md?raw';

export default function SecurityScreen() {
  const { i18n } = useTranslation();
  const content = i18n.language === 'id' ? securityContentId : securityContentEn;
  return (
    <LegalPageLayout>
      <ReactMarkdown>{content}</ReactMarkdown>
    </LegalPageLayout>
  );
}
