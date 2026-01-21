import React from 'react'
import { MoreScreen } from '@/features/more'
import { SeoHead } from '@core/utils/SeoHead'
import { APP_NAME } from '@core/config'

import { useTranslation } from 'react-i18next'

export default function MoreTab() {
  const { t } = useTranslation()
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
