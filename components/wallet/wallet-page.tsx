  useEffect(() => {
    if (activeView !== "deposit" || depositMode !== "direct") return;
    
    const intervalId = window.setInterval(() => {
      void triggerRefresh({ background: true });
    }, 15000);
    
    return () => window.clearInterval(intervalId);
  }, [activeView, depositMode, triggerRefresh]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void triggerRefresh({ background: true });
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, [triggerRefresh]);
