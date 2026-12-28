import React from 'react';
import { motion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { LEGAL_DOCS, legalPath } from '../utils/legalPaths.js';
import './LegalPageLayout.css';

export default function LegalPageLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const currentDoc = location.pathname.replace(/\/+$/, '').split('/').pop();

  const goBack = () => {
    if (location.key === 'default') navigate('/');
    else navigate(-1);
  };

  return (
    <motion.div
      className="legal-page-container"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.3 }}
    >
      <div className="legal-header">
        <button type="button" onClick={goBack} className="legal-back-button">
          <ArrowLeft size={16} /> {t('legal.back')}
        </button>
      </div>
      <div className="legal-content">
        {children}
        <nav className="legal-related" aria-label={t('legal.related')}>
          <h2>{t('legal.related')}</h2>
          <ul>
            {LEGAL_DOCS.filter((doc) => doc.id !== currentDoc).map((doc) => (
              <li key={doc.id}>
                <button type="button" onClick={() => navigate(legalPath(doc.id, i18n.language))}>
                  {t(doc.labelKey)}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </motion.div>
  );
}
