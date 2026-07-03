import { useEffect, useState } from "react";
import {
  Box, Card, CardContent, Grid, TextField, Button, Typography, Divider,
  Table, TableHead, TableRow, TableCell, TableBody, Chip, IconButton, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions, Select, MenuItem, FormControl, InputLabel, Alert,
} from "@mui/material";
import EditIcon   from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon    from "@mui/icons-material/Add";
import { authAPI } from "@/services/api";
import api from "@/services/api";
import PageHeader from "@/components/common/PageHeader";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useAuth } from "@/hooks/useAuth";
import { useNotify } from "@/hooks/useNotify";

const EMPTY_USER = { name: "", email: "", password: "", role: "employee" };

export default function SettingsPage() {
  const { user, hasRole } = useAuth();
  const notify = useNotify();
  const isAdmin = hasRole("admin");

  const [profile, setProfile] = useState({ name: "", email: "", phone: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  const [users, setUsers]       = useState([]);
  const [userForm, setUserForm] = useState(EMPTY_USER);
  const [userOpen, setUserOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [savingUser, setSavingUser]   = useState(false);
  const [deleteUser, setDeleteUser]   = useState(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [error, setError]       = useState("");

  useEffect(() => {
    if (user) setProfile({ name: user.name || "", email: user.email || "", phone: user.phone || "" });
    if (isAdmin) loadUsers();
  }, [user]);

  const loadUsers = async () => {
    try { const { data } = await api.get("/users/"); setUsers(data.users); }
    catch (_) {}
  };

  const saveProfile = async (e) => {
    e.preventDefault(); setSavingProfile(true);
    try {
      await api.put(`/users/${user.id}`, { name: profile.name, phone: profile.phone });
      notify.success("Profile updated");
    } catch (_) { notify.error("Update failed"); }
    finally { setSavingProfile(false); }
  };

  const openCreateUser = () => { setEditingUser(null); setUserForm(EMPTY_USER); setError(""); setUserOpen(true); };
  const openEditUser   = (u) => { setEditingUser(u); setUserForm({ name: u.name, email: u.email, password: "", role: u.role }); setError(""); setUserOpen(true); };

  const saveUser = async () => {
    setError(""); setSavingUser(true);
    try {
      if (editingUser) await api.put(`/users/${editingUser.id}`, { name: userForm.name, role: userForm.role });
      else await api.post("/users/", userForm);
      notify.success(editingUser ? "User updated" : "User created");
      setUserOpen(false); loadUsers();
    } catch (e) { setError(e.response?.data?.error || "Save failed"); }
    finally { setSavingUser(false); }
  };

  const doDeleteUser = async () => {
    setDeletingUser(true);
    try { await api.delete(`/users/${deleteUser.id}`); notify.success("User deleted"); setDeleteUser(null); loadUsers(); }
    catch (_) { notify.error("Delete failed"); } finally { setDeletingUser(false); }
  };

  const setF = (k) => (e) => setUserForm(p => ({ ...p, [k]: e.target.value }));

  const ROLE_COLOR = { admin: "error", accountant: "warning", employee: "info" };

  return (
    <>
      <PageHeader title="Settings" subtitle="Manage your profile and organisation settings" />

      <Grid container spacing={3}>
        {/* Profile */}
        <Grid item xs={12} md={5}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>My Profile</Typography>
              <Box component="form" onSubmit={saveProfile}>
                <TextField fullWidth size="small" label="Full Name" value={profile.name}
                  onChange={(e) => setProfile(p => ({ ...p, name: e.target.value }))}
                  sx={{ mb: 2 }} required />
                <TextField fullWidth size="small" label="Email" value={profile.email}
                  disabled sx={{ mb: 2 }} helperText="Email cannot be changed" />
                <TextField fullWidth size="small" label="Phone" value={profile.phone}
                  onChange={(e) => setProfile(p => ({ ...p, phone: e.target.value }))}
                  sx={{ mb: 3 }} />
                <Button type="submit" variant="contained" disabled={savingProfile}>
                  {savingProfile ? "Saving…" : "Save Profile"}
                </Button>
              </Box>

              <Divider sx={{ my: 3 }} />

              <Typography variant="h6" mb={2}>Organisation</Typography>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
                <Typography variant="body2" color="text.secondary">Name</Typography>
                <Typography variant="body2" fontWeight={500}>{user?.organization?.name}</Typography>
              </Box>
              {user?.organization?.gstin && (
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <Typography variant="body2" color="text.secondary">GSTIN</Typography>
                  <Typography variant="body2" fontWeight={500} sx={{ fontFamily: "monospace" }}>
                    {user?.organization?.gstin}
                  </Typography>
                </Box>
              )}
              <Box sx={{ display: "flex", justifyContent: "space-between", mt: 1 }}>
                <Typography variant="body2" color="text.secondary">Your Role</Typography>
                <Chip label={user?.role?.toUpperCase()} size="small"
                  color={ROLE_COLOR[user?.role] || "default"} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Users table (admin only) */}
        {isAdmin && (
          <Grid item xs={12} md={7}>
            <Card>
              <CardContent>
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
                  <Typography variant="h6">Team Members</Typography>
                  <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={openCreateUser}>
                    Add User
                  </Button>
                </Box>
                <Table size="small">
                  <TableHead><TableRow>
                    {["Name", "Email", "Role", "Status", "Actions"].map(h => <TableCell key={h}>{h}</TableCell>)}
                  </TableRow></TableHead>
                  <TableBody>
                    {users.map(u => (
                      <TableRow key={u.id} hover>
                        <TableCell sx={{ fontWeight: 500 }}>{u.name}</TableCell>
                        <TableCell sx={{ fontSize: 12 }}>{u.email}</TableCell>
                        <TableCell>
                          <Chip label={u.role_display} size="small"
                            color={ROLE_COLOR[u.role] || "default"} />
                        </TableCell>
                        <TableCell>
                          <Chip label={u.is_active ? "Active" : "Inactive"} size="small"
                            color={u.is_active ? "success" : "default"} />
                        </TableCell>
                        <TableCell>
                          <Tooltip title="Edit"><IconButton size="small" onClick={() => openEditUser(u)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                          {u.id !== user?.id && (
                            <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setDeleteUser(u)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>

      {/* Create/Edit user dialog */}
      <Dialog open={userOpen} onClose={() => setUserOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{editingUser ? "Edit User" : "Add Team Member"}</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <TextField fullWidth size="small" label="Full Name" value={userForm.name} onChange={setF("name")} required sx={{ mb: 2 }} />
          {!editingUser && (
            <>
              <TextField fullWidth size="small" label="Email" type="email" value={userForm.email} onChange={setF("email")} required sx={{ mb: 2 }} />
              <TextField fullWidth size="small" label="Password" type="password" value={userForm.password} onChange={setF("password")}
                required sx={{ mb: 2 }} helperText="Min 8 chars, one number, one special character" />
            </>
          )}
          <FormControl fullWidth size="small">
            <InputLabel>Role</InputLabel>
            <Select value={userForm.role} label="Role" onChange={setF("role")}>
              <MenuItem value="admin">Administrator</MenuItem>
              <MenuItem value="accountant">Accountant</MenuItem>
              <MenuItem value="employee">Employee</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setUserOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveUser} disabled={savingUser}>
            {savingUser ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteUser} title="Remove User?"
        message={`Remove "${deleteUser?.name}" from your organisation? They will lose all access.`}
        onConfirm={doDeleteUser} onCancel={() => setDeleteUser(null)} loading={deletingUser}
        confirmText="Remove" />
    </>
  );
}
