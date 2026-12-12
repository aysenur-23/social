import { ErrorBoundary } from "@/components/ErrorBoundary";
import StudioShell from "@/components/StudioShell";

export default function HomePage() {
  return (
    <ErrorBoundary>
      <StudioShell />
    </ErrorBoundary>
  );
}
