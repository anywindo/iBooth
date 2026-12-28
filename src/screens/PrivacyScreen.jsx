import React from 'react';
import LegalMarkdown from '../components/LegalMarkdown';
import { useTranslation } from 'react-i18next';
import LegalPageLayout from '../components/LegalPageLayout';
import privacyContentEn from '../assets/legal/privacy.md?raw';
import privacyContentId from '../assets/legal/privacy.id.md?raw';

export default function PrivacyScreen() {
  const { i18n } = useTranslation();
  const content = i18n.language === 'id' ? privacyContentId : privacyContentEn;
  return (
    <LegalPageLayout>
      <LegalMarkdown>{content}</LegalMarkdown>
    </LegalPageLayout>
  );
}
