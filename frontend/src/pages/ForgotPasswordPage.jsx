import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Card, CardContent, TextField, Button, Typography, Link, Alert } from "@mui/material";
import { authAPI } from "@/services/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState(""); const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setLoading(true);
    try { await authAPI.forgotPassword(email); setSent(true); }
    catch (_) { setSent(true); } // always show success to prevent enumeration
    finally { setLoading(false); }
  };

  return (
    <Box sx={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", bgcolor:"background.default", p:2 }}>
      <Card sx={{ width:"100%", maxWidth:420 }}>
        <CardContent sx={{ p:4 }}>
          <Typography variant="h5" fontWeight={700} mb={.5}>Forgot Password</Typography>
          <Typography variant="body2" color="text.secondary" mb={3}>Enter your email and we'll send a reset link.</Typography>
          {sent
            ? <Alert severity="success">If that email exists, a reset link has been sent. Check your inbox.</Alert>
            : <Box component="form" onSubmit={submit}>
                <TextField fullWidth label="Email" type="email" value={email} onChange={(e)=>setEmail(e.target.value)} required sx={{ mb:3 }} autoFocus />
                <Button fullWidth variant="contained" type="submit" size="large" disabled={loading}>
                  {loading ? "Sending…" : "Send Reset Link"}
                </Button>
              </Box>
          }
          <Typography variant="body2" textAlign="center" sx={{ mt:3 }}>
            <Link component={RouterLink} to="/login">← Back to login</Link>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
