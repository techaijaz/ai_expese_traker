import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import SideMenu from './SideMenu';
import BottomBar from './BottomBar';
import Header from './Header';
import TransactionPopup from '@/features/transactions/components/TransactionPopup';
import Chatbot from '@/components/chat/Chatbot';
import { useSessionBootstrap } from '@/hooks/useSessionBootstrap';
import { useAppResume } from '@/hooks/useAppResume';

function MainLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isTransactionOpen, setIsTransactionOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  // What the popup starts with, e.g. a card bill about to be paid
  const [prefill, setPrefill] = useState(null);
  const openTransaction = (values = null) => {
    setPrefill(values);
    setIsTransactionOpen(true);
  };

  useSessionBootstrap();
  useAppResume();

  return (
    <div className="app-layout overflow-hidden bg-bg">
      {/* Sidebar - Desktop relative, Mobile fixed */}
      <SideMenu isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />

      {/* Main Content Area */}
      <main className="main-content flex flex-col min-w-0">
        {/* Top Navbar */}
        <Header
          onMenuToggle={() => setIsSidebarOpen(true)}
          onNewTransaction={() => openTransaction()}
          onAssistant={() => setIsChatOpen((open) => !open)}
        />

        {/* View Surface */}
        <div className="main-scroll flex-1 overflow-y-auto relative outline-none">
          <div className="mx-auto w-full max-w-8xl">
            <Outlet
              context={{
                openTransactionPopup: openTransaction,
              }}
            />
          </div>
        </div>
        <BottomBar onNewTransaction={() => openTransaction()} onMore={() => setIsSidebarOpen(true)} />
      </main>

      {/* Global Transaction Popup */}
      <TransactionPopup
        open={isTransactionOpen}
        setOpen={setIsTransactionOpen}
        prefill={prefill}
      />

      {/* Global AI Chatbot */}
      <Chatbot isOpen={isChatOpen} setIsOpen={setIsChatOpen} />
    </div>
  );
}

export default MainLayout;
