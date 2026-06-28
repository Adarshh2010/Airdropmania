const fs = require('fs');
const path = './components/create-order/checkout-flow.tsx';
let code = fs.readFileSync(path, 'utf8');

// Replace {step < 3 && ...} with {step < 4 && ...} for LiquidityConfidence
code = code.replace(
  '{step < 3 && (\n          <div className="mt-4 lg:hidden">\n            <LiquidityConfidence compact />\n          </div>\n        )}',
  '{step < 4 && (\n          <div className="mt-4 lg:hidden">\n            <LiquidityConfidence compact />\n          </div>\n        )}'
);

// I will just read the file, locate the AnimatePresence block, and replace it entirely with a properly constructed one.
// The easiest way is to use a regex to find the AnimatePresence block and replace it, but since it's huge, 
// I will just do standard string replacements.

let newCode = code.replace(/\{step === 2 && \(\n\s*<m\.div\n\s*key="step-2"/, '{step === 3 && (\n            <m.div\n              key="step-3"');
newCode = newCode.replace(/\{step === 3 && createdOrder && \(\n\s*<SuccessReceipt/, '{step === 4 && createdOrder && (\n            <SuccessReceipt');

// Now we need to split step 1.
// Currently step 1 is:
/*
          {step === 1 && (
            <m.div
              key="step-1"
              ...
            >
              <AnimatePresence mode="wait">
                {addingPaymentType ? (
                  ...
                ) : (
                  <m.div
                    key="checkout-amount-step"
                    ...
                  >
              <div className="dashboard-card checkout-step-card rounded-[1.5rem] p-5 sm:p-6">
                ... amount card ...
              </div>

              <div className="dashboard-card checkout-step-card checkout-payout-card rounded-[1.5rem] p-5 sm:p-6">
                ... payout card ...
              </div>

                  </m.div>
                )}
              </AnimatePresence>
            </m.div>
          )}
*/

// Let's replace the middle of step 1 to extract the payout card.
const amountCardEnd = '              </div>\n\n              <div className="dashboard-card checkout-step-card checkout-payout-card';

const amountStepReplacement = `              </div>
                  </m.div>
              </AnimatePresence>
            </m.div>
          )}

          {step === 2 && (
            <m.div
              key="step-2"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.22, ease: premiumEase }}
              className="space-y-4"
            >
              <AnimatePresence mode="wait">
                {addingPaymentType ? (
                  <m.div
                    key="add-payment-form"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.18, ease: premiumEase }}
                    className="space-y-4"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setAddingPaymentType(null);
                        setAddPaymentError(null);
                      }}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-sidebar-foreground/55 hover:text-sidebar-foreground"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back to checkout
                    </button>

                    <div className="dashboard-card checkout-step-card rounded-[1.5rem] p-5 sm:p-6">
                      <h2 className="text-xl font-bold text-sidebar-foreground">
                        Add {addingPaymentType === "cdm" ? "Cash Deposit (CDM)" : addingPaymentType === "upi" ? "UPI" : "Bank Transfer"} Account
                      </h2>
                      <p className="mt-1 text-sm text-sidebar-foreground/55">
                        Provide payment credentials to settle your INR payout.
                      </p>

                      <form onSubmit={handleAddPaymentMethod} className="mt-5 space-y-4">
                        {addPaymentError && (
                          <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/20 dark:text-rose-200 border border-rose-500/10">
                            {addPaymentError}
                          </div>
                        )}

                        {addingPaymentType !== "upi" && (
                          <div>
                            <Label className="text-xs font-semibold text-sidebar-foreground/60">Bank Name</Label>
                            <Input
                              type="text"
                              placeholder="e.g. HDFC Bank"
                              value={newBankName}
                              onChange={(e) => setNewBankName(e.target.value)}
                              className="mt-1.5 h-11 rounded-xl"
                              required
                            />
                          </div>
                        )}

                        <div>
                          <Label className="text-xs font-semibold text-sidebar-foreground/60">
                            {addingPaymentType === "upi" ? "UPI ID" : "Account Number"}
                          </Label>
                          <Input
                            type="text"
                            placeholder={addingPaymentType === "upi" ? "e.g. name@upi" : "e.g. 50100234567890"}
                            value={addingPaymentType === "upi" ? newUpiId : newAccountNumber}
                            onChange={(e) => addingPaymentType === "upi" ? setNewUpiId(e.target.value) : setNewAccountNumber(e.target.value)}
                            className="mt-1.5 h-11 rounded-xl"
                            required
                          />
                        </div>

                        {addingPaymentType === "bank" && (
                          <div>
                            <Label className="text-xs font-semibold text-sidebar-foreground/60">IFSC Code</Label>
                            <Input
                              type="text"
                              placeholder="e.g. HDFC0000123"
                              value={newIfscCode}
                              onChange={(e) => setNewIfscCode(e.target.value)}
                              className="mt-1.5 h-11 rounded-xl"
                              required
                            />
                          </div>
                        )}

                        <div>
                          <Label className="text-xs font-semibold text-sidebar-foreground/60">Account Holder Name</Label>
                          <Input
                            type="text"
                            placeholder="e.g. Rahul Sharma"
                            value={newAccountHolder}
                            onChange={(e) => setNewAccountHolder(e.target.value)}
                            className="mt-1.5 h-11 rounded-xl"
                            required
                          />
                        </div>

                        <Button
                          type="submit"
                          disabled={isAddingPayment}
                          className="h-11 w-full rounded-xl bg-sidebar-primary text-white font-semibold shadow-md mt-4"
                        >
                          {isAddingPayment ? "Saving..." : "Add Payment Method"}
                        </Button>
                      </form>
                    </div>
                  </m.div>
                ) : (
                  <m.div
                    key="checkout-payout-step"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={{ duration: 0.18, ease: premiumEase }}
                    className="space-y-4"
                  >
                    <button
                      type="button"
                      onClick={() => goTo(1)}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-sidebar-foreground/55 hover:text-sidebar-foreground"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back to amount
                    </button>
              <div className="dashboard-card checkout-step-card checkout-payout-card rounded-[1.5rem] p-5 sm:p-6">`;

newCode = newCode.replace('              </div>\n\n              <div className="dashboard-card checkout-step-card checkout-payout-card rounded-[1.5rem] p-5 sm:p-6">', amountStepReplacement);

// Now remove the `addingPaymentType ? ... :` from step 1
const step1Start = `              <AnimatePresence mode="wait">
                {addingPaymentType ? (`;
const step1StartReplacement = `              <AnimatePresence mode="wait">
                  <m.div
                    key="checkout-amount-step"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={{ duration: 0.18, ease: premiumEase }}
                    className="space-y-4"
                  >
                    {/* Dummy ternary for match */}`;

// Actually let's just find the exact text in step 1 that we want to remove
// From: `<AnimatePresence mode="wait">\n                {addingPaymentType ? (`
// To: `) : (\n                  <m.div\n                    key="checkout-amount-step"`

// Using regular expression
newCode = newCode.replace(/<AnimatePresence mode="wait">\s*\{addingPaymentType \? \([\s\S]*?\) : \(\s*<m\.div\s*key="checkout-amount-step"/, '<AnimatePresence mode="wait">\n                  <m.div\n                    key="checkout-amount-step"');

// Fix step 2 Back button logic: `onClick={() => goTo(1)}` for Review is now `onClick={() => goTo(2)}`
// Step 3 is Review. It has `<button type="button" onClick={() => goTo(1)}` -> make it `goTo(2)`
newCode = newCode.replace(/\{step === 3 && \([\s\S]*?onClick=\{\(\) => goTo\(1\)\}/, (match) => {
  return match.replace('goTo(1)', 'goTo(2)');
});
newCode = newCode.replace('Step 2 · Review', 'Step 3 · Review');

// Fix StickyCta
const stickyCtaOld = `{step === 1 && !addingPaymentType && (
          <StickyCta
            label="Review order"
            disabled={!canContinueStep2}
            onClick={() => goTo(2)}
          />
        )}

        {step === 2 && (
          <>
            {submitError && <div className="mx-auto max-w-lg lg:max-w-none px-4 lg:px-0 mt-3"><DashboardAlert title={submitError} /></div>}
            <StickyCta
              label="Confirm withdrawal"
              disabled={!canSubmit}
              loading={isSubmitting}
              onClick={handleSubmitPayment}
            />
          </>
        )}`;

const stickyCtaNew = `{step === 1 && (
          <StickyCta
            label="Continue"
            disabled={!canContinueStep1}
            onClick={() => goTo(2)}
          />
        )}

        {step === 2 && !addingPaymentType && (
          <StickyCta
            label="Review order"
            disabled={!canContinueStep2}
            onClick={() => goTo(3)}
          />
        )}

        {step === 3 && (
          <>
            {submitError && <div className="mx-auto max-w-lg lg:max-w-none px-4 lg:px-0 mt-3"><DashboardAlert title={submitError} /></div>}
            <StickyCta
              label="Confirm withdrawal"
              disabled={!canSubmit}
              loading={isSubmitting}
              onClick={handleSubmitPayment}
            />
          </>
        )}`;

newCode = newCode.replace(stickyCtaOld, stickyCtaNew);

fs.writeFileSync(path, newCode);
