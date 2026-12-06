import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Briefcase,
  ChevronRight,
  FileText,
  Link2,
  LogOut,
  Mail,
  Send,
  UserRound,
  Wand2,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { Button3D } from "@/components/ui/Button3D";
import { Card, CardContent } from "@/components/ui/card";
import { useApp } from "@/context/AppContext";
import { getJourneyProgress } from "@/lib/journey";
import { initials } from "@/lib/utils";

function Stat({ icon: Icon, value, label, to }) {
  return (
    <Link
      to={to}
      className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-3 transition-colors hover:bg-pink-soft"
    >
      <Icon className="size-5 text-primary-ink" aria-hidden="true" />
      <span className="font-display text-xl font-extrabold tabular-nums text-foreground">
        {value}
      </span>
      <span className="text-xs font-semibold text-muted-foreground">
        {label}
      </span>
    </Link>
  );
}

export function AccountPage() {
  const {
    user,
    masterCV,
    selectedJobIds,
    tailoredByJobId,
    applicationHistory,
    logoutUser,
    connectPlatform,
  } = useApp();
  const [connecting, setConnecting] = useState("");
  const navigate = useNavigate();
  const progress = getJourneyProgress({
    masterCV,
    selectedJobIds,
    tailoredByJobId,
    applicationHistory,
  });
  const cvPercent = Math.round(Number(masterCV?.completeness) || 0);
  const roles = masterCV?.targetRole || masterCV?.targetRoles?.join(", ") || "";
  const name = user?.fullName || "";

  const connect = async (platform, label) => {
    setConnecting(platform);
    try {
      await connectPlatform(platform);
      toast.success(`S-a deschis ${label} în Chrome`, {
        description: "Loghează-te o dată; agentul va folosi sesiunea salvată.",
      });
    } catch {
      /* Shared error. */
    } finally {
      setConnecting("");
    }
  };

  const logout = () => {
    logoutUser();
    navigate("/auth");
  };

  return (
    <MobileShell title="Contul meu">
      <div className="flex flex-col gap-4">
        <Card>
          <CardContent className="flex items-center gap-4 pt-5 pb-5">
            <div
              aria-hidden="true"
              className="flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-pink border-b-4 border-b-pink-edge bg-pink-soft font-display text-xl font-extrabold text-primary-ink"
            >
              {initials(name) || <UserRound className="size-7" />}
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-xl font-extrabold text-foreground">
                {name || "Contul tău"}
              </h1>
              {user?.email ? (
                <p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                  <Mail className="size-4 shrink-0" aria-hidden="true" />
                  {user.email}
                </p>
              ) : null}
              {roles ? (
                <p className="mt-1 truncate text-sm font-semibold text-primary">
                  {roles}
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <section
          aria-labelledby="account-activity"
          className="flex flex-col gap-2"
        >
          <h2
            id="account-activity"
            className="text-xs font-bold uppercase tracking-wider text-primary"
          >
            Activitatea ta
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <Stat
              icon={FileText}
              value={`${cvPercent}%`}
              label="CV completat"
              to="/cv"
            />
            <Stat
              icon={Briefcase}
              value={selectedJobIds.length}
              label="Joburi selectate"
              to="/jobs"
            />
            <Stat
              icon={Wand2}
              value={progress.tailoredCount}
              label="CV-uri adaptate"
              to="/tailor"
            />
            <Stat
              icon={Send}
              value={`${progress.sentCount}/${progress.preparedCount}`}
              label="Trimise / pregătite"
              to="/apply"
            />
          </div>
        </section>

        <section
          aria-labelledby="account-sites"
          className="flex flex-col gap-2"
        >
          <h2
            id="account-sites"
            className="text-xs font-bold uppercase tracking-wider text-primary"
          >
            Conturi pe site-uri de joburi
          </h2>
          <p className="text-sm text-muted-foreground">
            Ca agentul să poată aplica singur, loghează-te o dată pe fiecare
            site în fereastra Chrome care se deschide. Parola rămâne doar pe
            site-ul respectiv.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              ["hipo", "Hipo"],
              ["ejobs", "eJobs"],
            ].map(([platform, label]) => (
              <Button3D
                key={platform}
                variant="secondary"
                size="sm"
                disabled={Boolean(connecting)}
                onClick={() => connect(platform, label)}
              >
                <Link2 className="size-4 text-primary-ink" aria-hidden="true" />
                Conectează {label}
              </Button3D>
            ))}
          </div>
        </section>

        <Link
          to="/cv"
          className="flex min-h-[56px] items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 font-bold text-foreground transition-colors hover:bg-pink-soft"
        >
          <span className="flex items-center gap-3">
            <FileText className="size-5 text-primary-ink" aria-hidden="true" />
            Profilul și CV-ul meu
          </span>
          <ChevronRight
            className="size-5 text-muted-foreground"
            aria-hidden="true"
          />
        </Link>

        <Button3D variant="secondary" fullWidth onClick={logout}>
          <LogOut className="size-5 text-primary-ink" aria-hidden="true" />
          Ieșire din cont
        </Button3D>
      </div>
    </MobileShell>
  );
}
