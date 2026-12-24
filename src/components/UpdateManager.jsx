import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isElectron } from '../core/platform.js';
import Dialog from './Dialog.jsx';
import { Button } from './Button.jsx';
import { useStore } from '../core/useStore.js';

const DISMISSED_VERSION_KEY = 'ibooth-dismissed-update-version';

function getDismissedVersion() {
  try {
    return localStorage.getItem(DISMISSED_VERSION_KEY) || '';
  } catch {
    return '';
  }
}

function setDismissedVersion(version) {
  try {
    localStorage.setItem(DISMISSED_VERSION_KEY, version || '');
  } catch {
    // Ignore storage failures.
  }
}

export function UpdateManager() {
  const { t } = useTranslation();
  const [updateInfo, setUpdateInfo] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const showToast = useStore((state) => state.showToast);

  useEffect(() => {
    const updater = window.electronAPI?.updater;
    if (!isElectron() || !updater) return undefined;

    const showIfNotDismissed = (info) => {
      if (!info?.version) return;
      if (getDismissedVersion() === info.version) return;
      setUpdateInfo(info);
      setIsOpen(true);
    };

    const openDialog = (info) => {
      if (!info?.version) return;
      setUpdateInfo(info);
      setIsOpen(true);
    };

    updater.getState?.()
      .then((state) => {
        if (state?.status === 'available') {
          showIfNotDismissed(state);
        }
      })
      .catch(() => {});

    const unsubscribeAvailable = updater.onUpdateAvailable?.(showIfNotDismissed);

    const handleManualCheck = async () => {
      if (!updater.check) return;
      try {
        const state = await updater.check();
        if (state?.status === 'available') {
          openDialog(state);
        } else if (state?.status === 'up-to-date') {
          showToast(t('update.upToDate'), 'success');
        } else if (state?.status === 'error') {
          showToast(t('update.checkFailed'), 'error');
        }
      } catch {
        showToast(t('update.checkFailed'), 'error');
      }
    };

    window.addEventListener('ibooth:check-update', handleManualCheck);

    return () => {
      if (typeof unsubscribeAvailable === 'function') {
        unsubscribeAvailable();
      }
      window.removeEventListener('ibooth:check-update', handleManualCheck);
    };
  }, [showToast, t]);

  const handleLater = () => {
    if (updateInfo?.version) {
      setDismissedVersion(updateInfo.version);
    }
    setIsOpen(false);
  };

  const handleOpenRelease = async () => {
    try {
      if (window.electronAPI?.updater?.openRelease) {
        await window.electronAPI.updater.openRelease();
      }
    } catch {
      // Ignore open failures.
    }
    setIsOpen(false);
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleLater}
      title={t('update.title')}
      size="sm"
      footer={
        <>
          <Button onClick={handleLater}>{t('update.later')}</Button>
          <Button variant="primary" onClick={handleOpenRelease}>{t('update.openGithub')}</Button>
        </>
      }
    >
      <p>
        {t('update.description', {
          version: updateInfo?.version ? `v${updateInfo.version}` : '',
          current: updateInfo?.currentVersion || ''
        })}
      </p>
      <p style={{ marginTop: '8px' }}>{t('update.hint')}</p>
    </Dialog>
  );
}
