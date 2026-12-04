import React from 'react';
import { ActionSheets } from './components/ActionSheets';
import { AppShell } from './components/AppShell';
import { HomeHodScreen } from './screens/HomeHodScreen';
import { HomeStaffScreen } from './screens/HomeStaffScreen';
import { InsightsScreen } from './screens/InsightsScreen';
import { WorkBoardScreen } from './screens/WorkBoardScreen';
import { HubProvider, useHubStore } from './store/useHubStore';

const HubViewport: React.FC = () => {
  const { state } = useHubStore();

  return (
    <AppShell>
      {state.activeTab === 'home' && <HomeStaffScreen />}
      {state.activeTab === 'approvals' && <HomeHodScreen />}
      {state.activeTab === 'work' && <WorkBoardScreen />}
      {state.activeTab === 'insights' && <InsightsScreen />}
      <ActionSheets />
    </AppShell>
  );
};

export default function App() {
  return (
    <HubProvider>
      <HubViewport />
    </HubProvider>
  );
}
