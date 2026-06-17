import React, { Component, ErrorInfo, ReactNode } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { Button } from "@/design/components/buttons";
import { AppText } from "@/design/components/typography/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { fontSize } from "@/design/tokens/typography";
import i18n from "@/languages";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  private handleRetry = () => {
    // Attempt to recover by resetting state
    // In a real app, you might want to force a reload or navigate to home
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={styles.container}>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.iconContainer}>
               <AppText variant="h1" style={styles.emoji}>😵</AppText>
            </View>
            <AppText variant="h2" style={styles.title}>
              {i18n.t('errors.boundaryTitle')}
            </AppText>
            <AppText variant="body" style={styles.message}>
              {this.state.error?.message || i18n.t('errors.unexpectedErrorDetailed')}
            </AppText>
            <Button label={i18n.t('errors.tryAgain')} onPress={this.handleRetry} variant="primary" size="lg" />
          </ScrollView>
        </SafeAreaView>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  iconContainer: {
    marginBottom: 20,
  },
  emoji: {
    fontSize: fontSize.xxxl,
  },
  title: {
    marginBottom: 10,
    textAlign: 'center',
  },
  message: {
    marginBottom: 30,
    textAlign: 'center',
    color: '#666',
  },
});
