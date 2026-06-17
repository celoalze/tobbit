import React from 'react'
import { useCallback } from 'react'
import { useFocusEffect } from 'expo-router'
import { MoreScreen } from '@/features/more'
import { SeoHead } from '@core/utils/SeoHead'
import { APP_NAME } from '@core/config'
import { useLayout } from '@/core/contexts/LayoutContext'
import { useLayoutMode } from '@/core/hooks/useLayoutMode'

import { useTranslation } from 'react-i18next'

export default function MoreTab() {
  const { t } = useTranslation()
  const { setActiveSection } = useLayout()
  const layoutMode = useLayoutMode()

  useFocusEffect(
    useCallback(() => {
      setActiveSection('you')
    }, [setActiveSection])
  )

  if (layoutMode !== 'mobile') {
    return null
  }

  return (
    <>
      <SeoHead
        title={`${t('navigation.more')} - ${APP_NAME}`}
        description={t('more.seoDescription')}
      />
      <MoreScreen />
    </>
  )
}
