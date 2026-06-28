const fs = require('fs');
const path = './components/create-order/checkout-flow.tsx';
let code = fs.readFileSync(path, 'utf8');

// Replace STEPS
code = code.replace(
  'const STEPS = ["Amount", "Review", "Success"] as const;',
  'const STEPS = ["Amount", "Payout", "Review", "Success"] as const;'
);

// Replace ProgressRail grid
code = code.replace(
  '<m.div className="grid grid-cols-3 gap-1">',
  '<m.div className="grid grid-cols-4 gap-1">'
);

// Replace canContinue
code = code.replace(
  'const canContinueStep1 = !walletLoading;\n  const rateLockExpired = Boolean(lockedRate) && rateLockRemaining <= 0;\n  const canContinueStep2 =\n    !walletLoading &&\n    !rateLoading &&\n    !rateRefreshing &&\n    !rateLockExpired &&\n    validUsdtAmount &&\n    !insufficientBalance &&\n    validAmount &&\n    selectedPayoutEligible &&\n    Boolean(selectedPayout);',
  'const rateLockExpired = Boolean(lockedRate) && rateLockRemaining <= 0;\n  const canContinueStep1 =\n    !walletLoading &&\n    !rateLoading &&\n    !rateRefreshing &&\n    !rateLockExpired &&\n    validUsdtAmount &&\n    !insufficientBalance &&\n    validAmount;\n  const canContinueStep2 = selectedPayoutEligible && Boolean(selectedPayout);'
);

// Replace goTo(3)
code = code.replace(
  '      goTo(3);\n    } catch (err) {',
  '      goTo(4);\n    } catch (err) {'
);

// Replace step === 3 header logic
code = code.replace(
  'step === 3 ? "checkout-flow-complete" : ""',
  'step === 4 ? "checkout-flow-complete" : ""'
);
code = code.replace(
  '{step < 3 && <ProgressRail step={step} />}',
  '{step < 4 && <ProgressRail step={step} />}'
);
code = code.replace(
  '{step < 3 && (\\n          <div className="mt-4 lg:hidden">\\n            <LiquidityConfidence compact />\\n          </div>\\n        )}',
  '{step < 4 && (\n          <div className="mt-4 lg:hidden">\n            <LiquidityConfidence compact />\n          </div>\n        )}'
);

// We need to split Step 1 into Step 1 and Step 2, and shift Step 2 to Step 3, and Step 3 to Step 4.
// Let's use string manipulation to carefully move the pieces.

fs.writeFileSync(path, code);
