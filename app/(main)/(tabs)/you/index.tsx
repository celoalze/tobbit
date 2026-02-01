import React from 'react'
import { useCallback } from 'react'
import { useFocusEffect } from 'expo-router'
import { MoreScreen } from '@/features/more'
import { SeoHead } from '@core/utils/SeoHead'
import { APP_NAME } from '@core/config'
import { useLayout } from '@/core/contexts/LayoutContext'

import { useTranslation } from 'react-i18next'

export default function MoreTab() {
  const { t } = useTranslation()
  const { setActiveSection } = useLayout()

  useFocusEffect(
    useCallback(() => {
      setActiveSection('you')
    }, [setActiveSection])
  )

  return (
    <>
      <SeoHead
        title={`${t('navigation.more')} - ${APP_NAME}`}
        description={t('more.seoDescription', `Explore more features on ${APP_NAME}.`)}
      />
      <MoreScreen />
    </>
  )
}
