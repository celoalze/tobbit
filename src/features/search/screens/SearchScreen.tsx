import { View, ActivityIndicator, FlatList, Platform, useWindowDimensions } from 'react-native';
import { useTheme } from '@/design/theme';
import { useTranslation } from 'react-i18next';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Header } from '@/design/components/header';
import { TrendingTopics, FilterBar, SearchResults, SuggestedProfiles } from '@/features/search';
import type { SearchFilter } from '../components/FilterBar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME, getProfilePath } from '@core/config';
import { Screen } from '@/design/components/navigation';
import { useLayout } from '@/core/contexts/LayoutContext';
import { useFocusEffect } from 'expo-router';

// Isolated Search Header component
const SearchHeader = React.memo(({ initialQuery, onSearch, onDebouncedChange, filter, onFilterSelect }: any) => {
  const [localQuery, setLocalQuery] = useState(initialQuery);
  const searchInputRef = React.useRef<any>(null);

  useEffect(() => {
    if (initialQuery && initialQuery !== localQuery) {
      setLocalQuery(initialQuery);
    }
  }, [initialQuery]);

  const handleChange = (text: string) => {
    setLocalQuery(text);
    onDebouncedChange(text);
  };

  const { t } = useTranslation();

  return (
    <View style={{ width: '100%' }}>
      <Header
        title={t('search.title')}
        variant="large"
        searchInput={{
          placeholder: t('search.placeholder'),
          value: localQuery,
          onChangeText: handleChange,
          onSubmitEditing: () => onSearch(localQuery),
          inputRef: searchInputRef,
        }}
        borderBottom={false}
      />
      {localQuery && localQuery.trim().length > 0 && (
        <FilterBar selected={filter} onSelect={onFilterSelect} />
      )}
    </View>
  );
});

SearchHeader.displayName = 'SearchHeader';

export const SearchScreen = () => {
  const { width } = useWindowDimensions();
  const theme = useTheme();
  const router = useRouter();
  const isDesktop = Platform.OS === 'web' && width >= 1024;
  const { q: qParam, filter: filterParam } = useLocalSearchParams<{ q?: string; filter?: string }>();

  // Derived initial state
  const initialQuery = Array.isArray(qParam) ? qParam?.[0] ?? '' : qParam ?? '';
  const initialFilter = (filterParam || 'top') as SearchFilter;

  const { setActiveSection } = useLayout();

  useFocusEffect(
    useCallback(() => {
      setActiveSection('search');
    }, [setActiveSection])
  );

  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [selectedFilter, setSelectedFilter] = useState<SearchFilter>(initialFilter);

  useEffect(() => {
    const newQuery = Array.isArray(qParam) ? qParam?.[0] ?? '' : qParam ?? '';
    if (newQuery && newQuery !== activeQuery) {
      setActiveQuery(newQuery);
    }
    if (filterParam) {
      setSelectedFilter(filterParam as SearchFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qParam, filterParam]);

  const handleSearch = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setActiveQuery('');
      return;
    }
    setActiveQuery(trimmed);
  }, []);

  const debounceTimer = React.useRef<any>(null);

  const onHeaderInputChange = useCallback((text: string) => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setActiveQuery(text);
    }, 500) as any; // Cast as any to avoid Timeout type mapping issues
  }, []);

  const handleFilterSelect = useCallback((f: SearchFilter) => {
    setSelectedFilter(f);
  }, []);

  const handleProfilePress = useCallback((handle: string) => {
    router.push(getProfilePath(handle) as any);
  }, [router]);

  const handleTopicPress = useCallback((topic: string) => {
    const searchTerm = topic;
    setActiveQuery(searchTerm);
    router.setParams({ q: searchTerm });
  }, [router]);

  const headerComponent = useMemo(() => (
    <SearchHeader
      initialQuery={initialQuery || activeQuery}
      onSearch={handleSearch}
      onDebouncedChange={onHeaderInputChange}
      filter={selectedFilter}
      onFilterSelect={handleFilterSelect}
    />
  ), [initialQuery, activeQuery, selectedFilter, handleSearch, onHeaderInputChange, handleFilterSelect]);

  const seoTitle = activeQuery.trim() ? `Search "${activeQuery}" - ${APP_NAME}` : `Search - ${APP_NAME}`;
  const seoDescription = activeQuery.trim() ? `Search results for "${activeQuery}" on ${APP_NAME}.` : `Search on ${APP_NAME}.`;

  return (
    <Screen noPadding safeAreaEdges={['left', 'right', 'top']}>
      <SeoHead title={seoTitle} description={seoDescription} />

      {headerComponent}

      {!activeQuery.trim() ? (
        <View style={{ flex: isDesktop ? 0 : 1, width: '100%', alignSelf: 'center' }}>
          {isDesktop ? (
            <View style={{ width: '100%', alignItems: 'center' }}>
              <View style={{ width: '100%' }}>
                <TrendingTopics onTopicPress={handleTopicPress} />
                <SuggestedProfiles variant="list" limit={5} />
              </View>
            </View>
          ) : (
            <FlatList
              data={['settings']}
              scrollEnabled={true}
              renderItem={() => (
                <View style={Platform.OS === 'web' ? { width: '100%', alignItems: 'center' } : undefined}>
                  <View style={Platform.OS === 'web' ? { width: '100%' } : undefined}>
                    <TrendingTopics onTopicPress={handleTopicPress} />
                    <SuggestedProfiles variant="list" limit={5} />
                  </View>
                </View>
              )}
            />
          )}
        </View>
      ) : (
        <SearchResults
          query={activeQuery}
          filter={selectedFilter}
          onProfilePress={handleProfilePress}
        />
      )}
    </Screen>
  );
};

export default SearchScreen;
