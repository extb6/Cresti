import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  Copy as CopyIcon,
  ExternalLink,
  QrCode,
  ShieldCheck,
  Zap,
  XCircle,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getPaymentMethods } from "@/lib/payment-methods";
import { money } from "@/lib/format";
import { qrDataUrl } from "@/lib/qr";
import { PageHeader, Panel } from "@/components/ui/DashboardUI";
import { CopyButton } from "@/components/app/CopyButton";
import { MethodIcon } from "@/components/app/MethodIcon";
import { DepositConfirmForm } from "@/components/app/DepositConfirmForm";
import { GatewayVerifyButton } from "@/components/app/GatewayVerifyButton";
import { GATEWAY_BY_ID, type GatewayProvider } from "@/lib/payment-gateways";

export const metadata = { title: "Complete Deposit" };
export const dynamic = "force-dynamic";

type DepositRow = {
  id: number;
  ref: string;
  method: string;
  amount: number;
  fee: number;
  status: string;
  address: string;
  network: string;
  proof_url: string;
  created_at: string;
  pay_url: string;
  pay_currency: string;
  pay_amount: string;
  gateway_ref: string;
  gateway_txid: string;
};

export default async function DepositConfirmPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const depositId = Number(id);
  if (!Number.isFinite(depositId)) notFound();

  const res = await sql<DepositRow>(
    `SELECT id, ref, method, amount::float8 AS amount, fee::float8 AS fee, status, address, network, proof_url, created_at,
            pay_url, pay_currency, pay_amount, gateway_ref, gateway_txid
     FROM deposits WHERE id = $1 AND user_id = $2`,
    [depositId, user.id],
  );
  const dep = res.rows[0];
  if (!dep) notFound();

  // Include inactive/gateway methods so an in-progress deposit still renders correctly.
  const method = (await getPaymentMethods("deposit", true)).find((m) => m.slug === dep.method);
  const gatewayMeta = method?.gateway && method.processing === "automatic" ? GATEWAY_BY_ID[method.gateway as GatewayProvider] : null;
  const isGateway = Boolean(gatewayMeta);
  const isBank = method?.category === "bank" || method?.category === "bank_transfer";
  const isCrypto = !isBank;
  const payAddress = dep.address || method?.details || "";
  const qr = isCrypto && payAddress ? await qrDataUrl(payAddress) : "";
  const bankLines = (method?.details || payAddress || "").split(/\r?\n/).filter((l) => l.trim());

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Complete your deposit — ${dep.ref}`}
        description={
          dep.status === "awaiting_proof"
            ? "Send the exact amount using the payment details below, then upload your payment receipt and confirm."
            : "Your deposit request has been submitted."
        }
        actions={
          <Link href="/app/deposits" className="btn-ghost px-4 py-2 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to deposits
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="space-y-6">
          <Panel title="Payment summary" subtitle="Step 2 of 3 complete — now complete the payment." icon={BadgeCheck}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <MethodIcon icon={method?.icon || ""} name={method?.name || dep.method} />
                <div>
                  <p className="text-sm font-semibold text-white">{method?.name || dep.method}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {dep.network || method?.network || "—"} · Reference <span className="font-mono">{dep.ref}</span>
                  </p>
                </div>
              </div>
              <span
                className={`badge ${
                  dep.status === "completed"
                    ? "border-neon-lime/30 bg-neon-lime/10 text-neon-lime"
                    : dep.status === "pending"
                      ? "border-neon-amber/30 bg-neon-amber/10 text-neon-amber"
                      : dep.status === "awaiting_proof"
                        ? "border-brand/30 bg-brand/10 text-brand-bright"
                        : "border-neon-red/30 bg-neon-red/10 text-neon-red"
                }`}
              >
                {dep.status === "awaiting_proof"
                  ? "Awaiting payment"
                  : dep.status === "pending"
                    ? "Awaiting approval"
                    : dep.status === "completed"
                      ? "Completed"
                      : dep.status === "cancelled"
                        ? "Cancelled"
                        : "Declined"}
              </span>
            </div>

            <dl className="mt-5 grid gap-2 sm:grid-cols-3">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                <dt className="text-[10px] uppercase tracking-wider text-slate-500">Amount</dt>
                <dd className="mt-1 font-mono text-lg font-bold text-white">{money(dep.amount)}</dd>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                <dt className="text-[10px] uppercase tracking-wider text-slate-500">Deposit fee</dt>
                <dd className="mt-1 font-mono text-lg font-bold text-white">{money(dep.fee)}</dd>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                <dt className="text-[10px] uppercase tracking-wider text-slate-500">You receive</dt>
                <dd className="mt-1 font-mono text-lg font-bold text-neon-lime">{money(Math.max(0, dep.amount - dep.fee))}</dd>
              </div>
            </dl>
          </Panel>

          {dep.status === "awaiting_proof" && (
            isGateway && gatewayMeta ? (
              <>
                {dep.pay_url ? (
                  <Panel title={`Complete payment on ${gatewayMeta.name}`} subtitle="You will be redirected to the secure hosted checkout." icon={ExternalLink}>
                    <div className="rounded-2xl border border-brand/20 bg-brand/[0.05] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-slate-500">Amount due</p>
                          <p className="mt-1 font-mono text-2xl font-bold text-white">{money(dep.amount)}</p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            Reference <span className="font-mono">{dep.ref}</span> · {gatewayMeta.name}
                          </p>
                        </div>
                        <a href={dep.pay_url} target="_blank" rel="noopener noreferrer" className="btn-primary px-4 py-2.5 text-xs">
                          Open {gatewayMeta.name} checkout <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                    <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                      {method?.instructions || gatewayMeta.description}
                    </p>
                    <div className="mt-4">
                      <GatewayVerifyButton depositId={dep.id} />
                    </div>
                  </Panel>
                ) : (
                  <Panel title={`Pay with ${gatewayMeta.name}`} subtitle="Send the exact crypto amount below — the gateway confirms it automatically." icon={Zap}>
                    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                      <div className="shrink-0 rounded-2xl border border-white/10 bg-white p-3">
                        {qr ? (
                          <img src={qr} alt="Payment QR code" className="h-44 w-44" />
                        ) : (
                          <span className="flex h-44 w-44 items-center justify-center text-xs text-slate-400">QR unavailable</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-3">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Wallet address</p>
                          <div className="mt-1.5 flex items-start gap-2 rounded-xl border border-white/10 bg-black/30 p-2.5">
                            <p className="min-w-0 flex-1 break-all font-mono text-[11px] leading-relaxed text-slate-200">{payAddress}</p>
                            <CopyButton value={payAddress} label="Copy" />
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-brand/25 bg-brand/10 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-brand-bright">
                            <CopyIcon className="h-3 w-3" /> Send exactly {money(dep.amount)}
                          </span>
                          {dep.pay_amount && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-neon-cyan/25 bg-neon-cyan/10 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-neon-cyan">
                              ≈ {dep.pay_amount} {dep.pay_currency}
                            </span>
                          )}
                          {(dep.network || dep.pay_currency) && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300">
                              Network: {dep.network || dep.pay_currency}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] leading-relaxed text-slate-400">
                          {method?.instructions || gatewayMeta.description}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4">
                      <GatewayVerifyButton depositId={dep.id} />
                    </div>
                  </Panel>
                )}
                <div className="neon-card border-neon-cyan/20">
                  <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-400">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-cyan" />
                    This deposit is processed automatically by {gatewayMeta.name}. No receipt upload or manual review is needed —
                    once the payment confirms, the amount is credited to your balance instantly.
                  </p>
                </div>
              </>
            ) : (
            <>
              {isCrypto ? (
                <Panel title="Send crypto payment" subtitle="Scan the QR code or copy the wallet address, then send the exact amount." icon={QrCode}>
                  <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                    <div className="shrink-0 rounded-2xl border border-white/10 bg-white p-3">
                      {qr ? (
                        <img src={qr} alt="Payment QR code" className="h-44 w-44" />
                      ) : (
                        <span className="flex h-44 w-44 items-center justify-center text-xs text-slate-400">QR unavailable</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-3">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Wallet address</p>
                        <div className="mt-1.5 flex items-start gap-2 rounded-xl border border-white/10 bg-black/30 p-2.5">
                          <p className="min-w-0 flex-1 break-all font-mono text-[11px] leading-relaxed text-slate-200">{payAddress}</p>
                          <CopyButton value={payAddress} label="Copy" />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-brand/25 bg-brand/10 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-brand-bright">
                          <CopyIcon className="h-3 w-3" /> Send exactly {money(dep.amount)}
                        </span>
                        {dep.network && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300">
                            Network: {dep.network}
                          </span>
                        )}
                      </div>
                      {method?.instructions && (
                        <p className="text-[11px] leading-relaxed text-slate-400">{method.instructions}</p>
                      )}
                    </div>
                  </div>
                </Panel>
              ) : (
                <Panel title="Bank transfer details" subtitle="Transfer the exact amount to the account below." icon={Building2}>
                  <div className="rounded-2xl border border-brand/20 bg-brand/[0.05] p-4">
                    {bankLines.length > 0 ? (
                      <dl className="space-y-2">
                        {bankLines.map((line, i) => {
                          const [k, ...rest] = line.split(":");
                          const value = rest.join(":").trim();
                          return (
                            <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-black/25 px-3.5 py-2.5">
                              <dt className="text-[11px] text-slate-400">{value ? k.trim() : `Detail ${i + 1}`}</dt>
                              <dd className="flex items-center gap-2 font-mono text-xs font-semibold text-slate-100">
                                <span className="break-all">{value || k.trim()}</span>
                                <CopyButton value={value || k.trim()} label="Copy" />
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    ) : (
                      <p className="text-xs text-slate-400">Bank details will be shared by support. Contact us if you need them.</p>
                    )}
                  </div>
                  {method?.instructions && (
                    <p className="mt-3 text-[11px] leading-relaxed text-slate-400">{method.instructions}</p>
                  )}
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-brand/25 bg-brand/10 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-brand-bright">
                    <Banknote className="h-3 w-3" /> Transfer exactly {money(dep.amount)} · Reference {dep.ref}
                  </p>
                </Panel>
              )}

              <Panel title="Upload payment receipt" subtitle="Step 3 of 3 — attach your proof and confirm." icon={ShieldCheck}>
                <DepositConfirmForm depositId={dep.id} />
              </Panel>
            </>
            )
          )}

          {dep.status === "pending" && (
            <div className="neon-card border-neon-amber/25">
              <p className="flex items-center gap-2 text-sm font-semibold text-neon-amber">
                <Clock className="h-4 w-4" /> Awaiting admin approval
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Your payment receipt was received and your deposit is queued for review. Once approved,{" "}
                {money(Math.max(0, dep.amount - dep.fee))} will be credited to your available balance and you&apos;ll be
                notified by email.
              </p>
              {dep.proof_url && (
                <a href={dep.proof_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-[11px] font-semibold text-brand-bright hover:underline">
                  View uploaded receipt
                </a>
              )}
              <div className="mt-4">
                <Link href="/app/deposits" className="btn-primary px-4 py-2 text-xs">
                  Go to deposits <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}

          {dep.status === "completed" && (
            <div className="neon-card border-neon-lime/25">
              <p className="flex items-center gap-2 text-sm font-semibold text-neon-lime">
                <CheckCircle2 className="h-4 w-4" /> Deposit completed
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                {money(Math.max(0, dep.amount - dep.fee))} was credited to your available balance.
              </p>
              <div className="mt-4">
                <Link href="/app" className="btn-primary px-4 py-2 text-xs">
                  Back to dashboard <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}

          {(dep.status === "cancelled" || dep.status === "rejected") && (
            <div className="neon-card border-neon-red/25">
              <p className="flex items-center gap-2 text-sm font-semibold text-neon-red">
                <XCircle className="h-4 w-4" /> {dep.status === "cancelled" ? "Deposit cancelled" : "Deposit declined"}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                This deposit request is no longer active. You can start a new deposit at any time.
              </p>
              <div className="mt-4">
                <Link href="/app/deposits" className="btn-primary px-4 py-2 text-xs">
                  Start a new deposit <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="neon-card">
            <h2 className="text-sm font-semibold text-white">How this works</h2>
            <ol className="mt-3 space-y-3 text-xs leading-relaxed text-slate-400">
              {isGateway && gatewayMeta ? (
                <>
                  <li className="flex gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand/20 font-mono text-[10px] font-bold text-brand-bright">1</span>
                    {dep.pay_url ? (
                      <>Open the {gatewayMeta.name} checkout and pay {money(dep.amount)}.</>
                    ) : (
                      <>Send exactly {money(dep.amount)} in {dep.pay_currency || "crypto"} to the address shown.</>
                    )}
                  </li>
                  <li className="flex gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand/20 font-mono text-[10px] font-bold text-brand-bright">2</span>
                    The gateway confirms the payment on-chain automatically.
                  </li>
                  <li className="flex gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand/20 font-mono text-[10px] font-bold text-brand-bright">3</span>
                    Your balance is credited instantly — no receipt or admin approval required.
                  </li>
                </>
              ) : (
                <>
                  <li className="flex gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand/20 font-mono text-[10px] font-bold text-brand-bright">1</span>
                    Send exactly {money(dep.amount)} using the {isCrypto ? "wallet address or QR code" : "bank details"} shown.
                  </li>
                  <li className="flex gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand/20 font-mono text-[10px] font-bold text-brand-bright">2</span>
                    Upload a screenshot of your completed payment receipt below the details.
                  </li>
                  <li className="flex gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand/20 font-mono text-[10px] font-bold text-brand-bright">3</span>
                    Click <span className="font-semibold text-slate-200">Confirm deposit</span>. Our team reviews it and the
                    balance reflects in your dashboard once approved.
                  </li>
                </>
              )}
            </ol>
          </div>
          <div className="neon-card border-neon-amber/20">
            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-400">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon-amber" />
              Only send funds on the selected network. Transfers on the wrong network or to a different address cannot
              be recovered.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
