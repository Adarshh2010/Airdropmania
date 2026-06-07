"use client";

import { useEffect, useState } from "react";
import {
  DollarSign,
  Link as LinkIcon,
  Smartphone,
  Building,
  Zap,
  Clock,
  Banknote,
  Check,
  Save,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useRate } from "@/components/rate-provider";
import { fetchWalletAddresses } from "@/lib/db/settings";
import type { WalletDepositNetwork } from "@/lib/db/wallet";

const chains = [
  { id: "trc20", name: "TRC20 (Tron)", enabled: true, fee: "1" },
  { id: "bep20", name: "BEP20 (BSC)", enabled: true, fee: "0.5" },
  { id: "erc20", name: "ERC20 (Ethereum)", enabled: true, fee: "5" },
  { id: "sol", name: "SOL (Solana)", enabled: true, fee: "0.5" },
  { id: "base", name: "Base USDC", enabled: true, fee: "0.5" },
];

const paymentMethods = [
  { id: "cdm", name: "CDM (Recommended)", icon: Banknote, enabled: true },
  { id: "upi", name: "UPI", icon: Smartphone, enabled: true },
  { id: "bank", name: "Bank Transfer", icon: Building, enabled: true },
  { id: "neft", name: "NEFT", icon: Zap, enabled: true },
  { id: "imps", name: "IMPS", icon: Clock, enabled: true },
];

export default function AdminSettingsPage() {
  const {
    rate,
    baseUsdInr,
    customRate,
    mode,
    spread,
    loading: rateLoading,
    saving: rateSaving,
    saveRateMode,
  } = useRate();
  const [rateMode, setRateMode] = useState(mode);
  const [rateInput, setRateInput] = useState(customRate.toFixed(2));
  const [minAmount, setMinAmount] = useState("100");
  const [maxAmount, setMaxAmount] = useState("50000");
  const [chainSettings, setChainSettings] = useState(chains);
  const [paymentSettings, setPaymentSettings] = useState(paymentMethods);
  const [walletAddresses, setWalletAddresses] = useState<Partial<Record<WalletDepositNetwork, string>>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");

  useEffect(() => {
    if (isSaving || rateSaving) return;
    setRateMode(mode);
    setRateInput(customRate.toFixed(2));
  }, [customRate, isSaving, mode, rateSaving]);

  useEffect(() => {
    fetchWalletAddresses()
      .then(setWalletAddresses)
      .catch(() => setWalletAddresses({}));
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveRateMode({
        mode: rateMode,
        customRate: Number.parseFloat(rateInput),
      });
      setSavedMessage("Settings saved successfully!");
      setTimeout(() => setSavedMessage(""), 3000);
    } catch {
      setSavedMessage("Could not save settings. Please try again.");
      setTimeout(() => setSavedMessage(""), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleChain = (id: string) => {
    setChainSettings((prev) =>
      prev.map((chain) =>
        chain.id === id ? { ...chain, enabled: !chain.enabled } : chain
      )
    );
  };

  const updateChainFee = (id: string, fee: string) => {
    setChainSettings((prev) =>
      prev.map((chain) => (chain.id === id ? { ...chain, fee } : chain))
    );
  };

  const togglePayment = (id: string) => {
    setPaymentSettings((prev) =>
      prev.map((method) =>
        method.id === id ? { ...method, enabled: !method.enabled } : method
      )
    );
  };

  return (
    <div className="p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl lg:text-3xl font-serif font-semibold text-sidebar-foreground">
            Settings
          </h1>
          <p className="text-sidebar-foreground/60 mt-1">
            Manage rates, chains, and payment methods
          </p>
        </div>
        <div className="flex items-center gap-3">
          {savedMessage && (
            <span
              className="text-sm text-green-400 flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              {savedMessage}
            </span>
          )}
          <Button
            onClick={handleSave}
            disabled={isSaving || rateSaving || rateLoading}
            className="bg-sidebar-primary hover:bg-sidebar-primary/90 gap-2"
          >
            {isSaving || rateSaving ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save Changes
          </Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Rate Settings */}
        <div
          className="bg-sidebar-accent/30 rounded-2xl border border-sidebar-border p-6"
        >
          <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2 mb-6">
            <DollarSign className="w-5 h-5 text-sidebar-primary" />
            Exchange Rate
          </h2>

          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3">
              {(["default", "custom"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setRateMode(item)}
                  className={`rounded-xl border p-4 text-left transition-all active:scale-[0.985] ${
                    rateMode === item
                      ? "border-sidebar-primary bg-sidebar-primary/10 text-sidebar-primary"
                      : "border-sidebar-border bg-sidebar text-sidebar-foreground/70 hover:bg-sidebar-accent"
                  }`}
                >
                  <span className="block text-sm font-semibold">
                    {item === "default" ? "Default Live" : "Custom Fixed"}
                  </span>
                  <span className="mt-1 block text-xs text-sidebar-foreground/55">
                    {item === "default"
                      ? "USD/INR + ₹1 spread"
                      : "Manual override"}
                  </span>
                </button>
              ))}
            </div>

            <div>
              <Label className="text-sidebar-foreground">
                USDT to INR Rate
              </Label>
              <div className="relative mt-2">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sidebar-foreground/60">
                  {"\u20B9"}
                </span>
                <Input
                  type="number"
                  value={
                    rateLoading
                      ? ""
                      : rateMode === "custom"
                        ? rateInput
                        : rate.toFixed(2)
                  }
                  onChange={(e) => setRateInput(e.target.value)}
                  className="pl-8 h-12 text-xl font-semibold bg-sidebar border-sidebar-border text-sidebar-foreground"
                  step="0.01"
                  disabled={rateMode === "default" || rateLoading}
                />
              </div>
              <p className="text-xs text-sidebar-foreground/60 mt-2">
                {rateLoading
                  ? "Fetching live market rate..."
                  : (
                    <>
                      Current rate: 1 USDT = {"\u20B9"}{rate.toFixed(2)}
                      {rateMode === "default"
                        ? ` · Live USD/INR ${baseUsdInr.toFixed(2)} + ₹${spread.toFixed(2)} spread`
                        : " · Custom override active"}
                    </>
                  )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sidebar-foreground">
                  Minimum Amount (USDT)
                </Label>
                <Input
                  type="number"
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  className="mt-2 bg-sidebar border-sidebar-border text-sidebar-foreground"
                />
              </div>
              <div>
                <Label className="text-sidebar-foreground">
                  Maximum Amount (USDT)
                </Label>
                <Input
                  type="number"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  className="mt-2 bg-sidebar border-sidebar-border text-sidebar-foreground"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Chain Settings */}
        <div
          className="bg-sidebar-accent/30 rounded-2xl border border-sidebar-border p-6"
        >
          <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2 mb-6">
            <LinkIcon className="w-5 h-5 text-sidebar-primary" />
            Supported Chains
          </h2>

          <div className="space-y-4">
            {chainSettings.map((chain) => (
              <div
                key={chain.id}
                className={`p-4 rounded-xl border transition-all ${
                  chain.enabled
                    ? "bg-sidebar-accent border-sidebar-primary/30"
                    : "bg-sidebar border-sidebar-border opacity-60"
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-medium text-sidebar-foreground">
                    {chain.name}
                  </span>
                  <Switch
                    checked={chain.enabled}
                    onCheckedChange={() => toggleChain(chain.id)}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-sidebar-foreground/60">
                    Fee (USDT):
                  </Label>
                  <Input
                    type="number"
                    value={chain.fee}
                    onChange={(e) => updateChainFee(chain.id, e.target.value)}
                    className="h-8 w-24 text-sm bg-sidebar border-sidebar-border text-sidebar-foreground"
                    step="0.1"
                    disabled={!chain.enabled}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Methods */}
        <div
          className="bg-sidebar-accent/30 rounded-2xl border border-sidebar-border p-6 lg:col-span-2"
        >
          <h2 className="text-lg font-semibold text-sidebar-foreground flex items-center gap-2 mb-6">
            <Building className="w-5 h-5 text-sidebar-primary" />
            Payment Methods
          </h2>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {paymentSettings.map((method) => {
              const Icon = method.icon;
              return (
                <div
                  key={method.id}
                  className={`p-4 rounded-xl border text-center transition-all ${
                    method.enabled
                      ? "bg-sidebar-accent border-sidebar-primary/30"
                      : "bg-sidebar border-sidebar-border opacity-60"
                  }`}
                >
                  <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-sidebar-primary/20 flex items-center justify-center">
                    <Icon
                      className={`w-6 h-6 ${
                        method.enabled
                          ? "text-sidebar-primary"
                          : "text-sidebar-foreground/40"
                      }`}
                    />
                  </div>
                  <p className="font-medium text-sidebar-foreground mb-3">
                    {method.name}
                  </p>
                  <Switch
                    checked={method.enabled}
                    onCheckedChange={() => togglePayment(method.id)}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Wallet Addresses */}
        <div
          className="bg-sidebar-accent/30 rounded-2xl border border-sidebar-border p-6 lg:col-span-2"
        >
          <h2 className="text-lg font-semibold text-sidebar-foreground mb-6">
            Wallet Addresses
          </h2>

          <div className="space-y-4">
            {chainSettings
              .filter((c) => c.enabled)
              .map((chain) => (
                <div key={chain.id}>
                  <Label className="text-sidebar-foreground">
                    {chain.name} Wallet
                  </Label>
                  <Input
                    placeholder={`Enter ${chain.name} wallet address`}
                    className="mt-2 bg-sidebar border-sidebar-border text-sidebar-foreground font-mono"
                    value={walletAddresses[chain.id as WalletDepositNetwork] ?? ""}
                    readOnly
                  />
                </div>
              ))}
          </div>
        </div>

        {/* Notification Settings */}
        <div
          className="bg-sidebar-accent/30 rounded-2xl border border-sidebar-border p-6 lg:col-span-2"
        >
          <h2 className="text-lg font-semibold text-sidebar-foreground mb-6">
            Notification Settings
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="flex items-center justify-between p-4 rounded-xl bg-sidebar-accent border border-sidebar-border">
              <div>
                <p className="font-medium text-sidebar-foreground">
                  New Order Alerts
                </p>
                <p className="text-sm text-sidebar-foreground/60">
                  Get notified for new orders
                </p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between p-4 rounded-xl bg-sidebar-accent border border-sidebar-border">
              <div>
                <p className="font-medium text-sidebar-foreground">
                  Large Transaction Alerts
                </p>
                <p className="text-sm text-sidebar-foreground/60">
                  Orders above 5,000 USDT
                </p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between p-4 rounded-xl bg-sidebar-accent border border-sidebar-border">
              <div>
                <p className="font-medium text-sidebar-foreground">
                  Failed Transaction Alerts
                </p>
                <p className="text-sm text-sidebar-foreground/60">
                  Get notified for failures
                </p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between p-4 rounded-xl bg-sidebar-accent border border-sidebar-border">
              <div>
                <p className="font-medium text-sidebar-foreground">
                  Daily Summary
                </p>
                <p className="text-sm text-sidebar-foreground/60">
                  End of day report
                </p>
              </div>
              <Switch />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
