import { Suspense } from "react";
import SettingsForm from "@/app/components/site-comp/settings-form";
import { Skeleton } from "@/app/components/site-comp/skeleton";

const display = { fontVariationSettings: '"opsz" 144, "SOFT" 0, "WONK" 1' };

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-20 pb-20 max-w-6xl mx-auto w-full">
      <div>
        <h1 className="pt-15 font-display italic font-light text-8xl" style={display}>
          Settings.
        </h1>
        <p className="pt-5 text-xl font-sans text-mute">Make it yours.</p>
      </div>

      <Suspense fallback={<SettingsSkeleton />}>
        <SettingsForm />
      </Suspense>
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className="flex max-w-xl flex-col gap-10">
      {/* Three field rows: label + input */}
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}

      {/* Save button */}
      <Skeleton className="h-12 w-full" />
    </div>
  );
}