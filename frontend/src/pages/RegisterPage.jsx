import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Box, Card, CardContent, TextField, Button, Typography, Link, Alert, Grid } from "@mui/material";
import { authAPI } from "@/services/api";
import { useNotify } from "@/hooks/useNotify";

export default function RegisterPage() {
  const navigate = useNavigate();
  const notify = useNotify();
  const [form, setForm] = useState({ org_name:"", name:"", email:"", password:"", gstin:"" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const set = (k)=>(e)=>setForm(p=>({...p,[k]:e.target.value}));

  const submit = async (e) => {
    e.preventDefault(); setLoading(true); setError("");
    try {
      await authAPI.register(form);
      notify.success("Account created! Please login.");
      navigate("/login");
    } catch(err) {
      setError(err.response?.data?.error || "Registration failed");
    } finally { setLoading(false); }
  };

  return (
    <Box sx={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", bgcolor:"background.default", p:2 }}>
      <Card sx={{ width:"100%", maxWidth:500 }}>
        <CardContent sx={{ p:4 }}>
          <Typography variant="h5" fontWeight={700} textAlign="center" mb={.5}>Create your account</Typography>
          <Typography variant="body2" color="text.secondary" textAlign="center" mb={3}>Start managing your business finances</Typography>
          {error && <Alert severity="error" sx={{ mb:2 }}>{error}</Alert>}
          <Box component="form" onSubmit={submit}>
            <TextField fullWidth label="Organisation Name" value={form.org_name} onChange={set("org_name")} required sx={{ mb:2 }} />
            <TextField fullWidth label="GSTIN (optional)" value={form.gstin} onChange={set("gstin")} sx={{ mb:2 }} inputProps={{ maxLength:15 }} />
            <Grid container spacing={2} sx={{ mb:2 }}>
              <Grid item xs={12} sm={6}><TextField fullWidth label="Your Full Name" value={form.name} onChange={set("name")} required /></Grid>
              <Grid item xs={12} sm={6}><TextField fullWidth label="Email" type="email" value={form.email} onChange={set("email")} required /></Grid>
            </Grid>
            <TextField fullWidth label="Password" type="password" value={form.password} onChange={set("password")}
              required sx={{ mb:3 }} helperText="Min 8 chars, one number, one special character" />
            <Button fullWidth variant="contained" type="submit" size="large" disabled={loading}>
              {loading ? "Creating…" : "Create Account"}
            </Button>
          </Box>
          <Typography variant="body2" textAlign="center" sx={{ mt:3 }}>
            Already have an account?{" "}<Link component={RouterLink} to="/login">Sign in</Link>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
