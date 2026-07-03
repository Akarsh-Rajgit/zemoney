import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Box, Card, CardContent, TextField, Button, Typography, Alert } from "@mui/material";
import { authAPI } from "@/services/api";
import { useNotify } from "@/hooks/useNotify";

export default function ResetPasswordPage() {
  const [params] = useSearchParams(); const navigate = useNavigate(); const notify = useNotify();
  const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false); const [error, setError] = useState("");
  const token = params.get("token");

  const submit = async (e) => {
    e.preventDefault(); if(password!==confirm){ setError("Passwords do not match"); return; }
    setLoading(true); setError("");
    try { await authAPI.resetPassword(token, password); notify.success("Password reset! Please login."); navigate("/login"); }
    catch(err) { setError(err.response?.data?.error || "Reset failed"); }
    finally { setLoading(false); }
  };

  return (
    <Box sx={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", bgcolor:"background.default", p:2 }}>
      <Card sx={{ width:"100%", maxWidth:420 }}>
        <CardContent sx={{ p:4 }}>
          <Typography variant="h5" fontWeight={700} mb={3}>Set New Password</Typography>
          {!token && <Alert severity="error">Invalid or missing reset token.</Alert>}
          {token && <>
            {error && <Alert severity="error" sx={{ mb:2 }}>{error}</Alert>}
            <Box component="form" onSubmit={submit}>
              <TextField fullWidth label="New Password" type="password" value={password}
                onChange={(e)=>setPassword(e.target.value)} required sx={{ mb:2 }}
                helperText="Min 8 chars, one number, one special character" />
              <TextField fullWidth label="Confirm Password" type="password" value={confirm}
                onChange={(e)=>setConfirm(e.target.value)} required sx={{ mb:3 }} />
              <Button fullWidth variant="contained" type="submit" size="large" disabled={loading}>
                {loading ? "Resetting…" : "Reset Password"}
              </Button>
            </Box>
          </>}
        </CardContent>
      </Card>
    </Box>
  );
}
