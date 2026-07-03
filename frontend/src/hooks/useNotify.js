import { useSnackbar } from "notistack";
export function useNotify() {
  const { enqueueSnackbar } = useSnackbar();
  return {
    success: (msg) => enqueueSnackbar(msg, { variant: "success" }),
    error:   (msg) => enqueueSnackbar(msg, { variant: "error" }),
    info:    (msg) => enqueueSnackbar(msg, { variant: "info" }),
    warning: (msg) => enqueueSnackbar(msg, { variant: "warning" }),
  };
}
