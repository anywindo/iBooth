import React from 'react';
import LegalMarkdown from '../components/LegalMarkdown';
import { useTranslation } from 'react-i18next';
import LegalPageLayout from '../components/LegalPageLayout';
import cookieContentEn from '../assets/legal/cookie.md?raw';
import cookieContentId from '../assets/legal/cookie.id.md?raw';

export default function CookieScreen() {
  const { i18n } = useTranslation();
  const content = i18n.language === 'id' ? cookieContentId : cookieContentEn;
  return (
    <LegalPageLayout>
      <LegalMarkdown>{content}</LegalMarkdown>
    </LegalPageLayout>
  );
}
