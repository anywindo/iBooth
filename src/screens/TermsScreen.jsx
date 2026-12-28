import React from 'react';
import LegalMarkdown from '../components/LegalMarkdown';
import { useTranslation } from 'react-i18next';
import LegalPageLayout from '../components/LegalPageLayout';
import termsContentEn from '../assets/legal/terms.md?raw';
import termsContentId from '../assets/legal/terms.id.md?raw';

export default function TermsScreen() {
  const { i18n } = useTranslation();
  const content = i18n.language === 'id' ? termsContentId : termsContentEn;
  return (
    <LegalPageLayout>
      <LegalMarkdown>{content}</LegalMarkdown>
    </LegalPageLayout>
  );
}
