import { Alert, Button, Chip, Skeleton, Stack } from "@mui/material";
import { useReadiness } from "../../api/health/health.queries";

export function ServiceStatus() {
  const readiness = useReadiness();
  if (readiness.isPending)
    return <Skeleton width={170} aria-label="Checking service status" />;
  if (readiness.isError)
    return (
      <Alert
        severity="warning"
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => void readiness.refetch()}
            disabled={readiness.isFetching}
          >
            Retry
          </Button>
        }
      >
        The API or database is unavailable. Your browser has not saved any
        profile data.
      </Alert>
    );
  return (
    <Stack direction="row">
      <Chip
        size="small"
        variant="outlined"
        color="success"
        label="API & database connected"
      />
    </Stack>
  );
}
