 'use client'

import React, { useState, useEffect } from 'react'
import axios from 'axios'
import {
  Box,
  Paper,
  Typography,
  TextField,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Breadcrumbs,
  Link,
  Button,
  MenuItem,
  CircularProgress,
  Alert,
  Snackbar,
  Autocomplete,
  IconButton,
} from '@mui/material'
import {
  NavigateNext as NavigateNextIcon,
  Delete as DeleteIcon,
  CloudUpload as UploadIcon,
  Close as CloseIcon,
} from '@mui/icons-material'
import Sidebar from '../main/Sidebar'
import Header from '../main/Header'
import { useRouter, useParams } from 'next/navigation'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL

const IMPREST_STATUSES = [
  'Draft',
  'Submitted',
  'HODApproved',
  'HODRejected',
  'FinanceApproved',
  'FinanceRejected',
  'Completed',
  'Cancelled',
]

interface RequestLine {
  breakdown_id?: number
  srNo: string
  debtor_code?: string
  debtor_name?: string
  description: string
  gl_account: string
  account_name: string
  estimated_amount: string
  approved_amount?: string
  spent_amount?: string
  supplier_no: string
}

interface User {
  id: number
  username?: string
  user_name?: string
  name?: string
  first_name?: string
  last_name?: string
}

interface Department {
  id?: number
  department_id?: number
  name?: string
  department_name?: string
}

interface Project {
  id?: number
  ProjectLink?: number
  project_name?: string
  ProjectName?: string
  name?: string
}

// ✅ FIX: Use Account field (same as create form), keep DCLink as optional
interface Client {
  Account: number
  DCLink?: number
  Name: string
}

interface Account { Master_Sub_Account: string; Description: string }

interface Attachment {
  attachment_id: number
  file_name: string
  file_path: string
  file_size: number
  attachment_type: string
}

interface LoggedInUser {
  id: number
  user_name: string
  department: string
  department_id: number
  role_name: string
  permissions: {
    can_approve_documents: boolean
    can_create_payment_transfers: boolean
    can_access_all_documents: boolean
    can_access_department_documents: boolean
  }
  individual_role: string
}

// Field style helpers
const fixedField = {
  width: '100%',
  '& .MuiOutlinedInput-root': { height: 40 },
  '& input': { padding: '8px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
}
const tableFieldStyle = {
  width: '100%',
  '& .MuiOutlinedInput-root': { height: 42, paddingRight: '6px' },
  '& input': { padding: '8px 10px', fontSize: '14px' },
}

// Status badge colors
const statusBadgeColor: Record<string, string> = {
  Draft:           '#6B7280',
  Submitted:       '#2563EB',
  HODApproved:     '#FF9800',
  HODRejected:     '#EF5350',
  FinanceApproved: '#4CAF50',
  FinanceRejected: '#EF5350',
  Completed:       '#1976D2',
  Cancelled:       '#9E9E9E',
}

export default function EditImprestDetailsPage() {
  const router = useRouter()
  const { id }  = useParams()

  const [selectedMenu, setSelectedMenu] = useState('Imprest')
  const [loading,      setLoading]      = useState(true)
  const [saving,       setSaving]       = useState(false)

  const [loggedInUser, setLoggedInUser] = useState<LoggedInUser | null>(null)

  const [alert, setAlert] = useState<{
    open: boolean; message: string; severity: 'success' | 'error' | 'info' | 'warning'
  }>({ open: false, message: '', severity: 'success' })

  // Dropdowns
  const [users,       setUsers]       = useState<User[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [projects,    setProjects]    = useState<Project[]>([])
  const [clients,     setClients]     = useState<Client[]>([])
  const [accounts,    setAccounts]    = useState<Account[]>([])

  // Form
  const [formData, setFormData] = useState({
    imprestNumber: '',
    userRequester: '' as number | '',
    status:        '',
    userEntered:   '' as number | '',
    project:       '' as number | '',
    department:    '' as string | '',
    purpose:       '',
  })

  const [requestLines,        setRequestLines]        = useState<RequestLine[]>([])
  const [existingAttachments, setExistingAttachments] = useState<Attachment[]>([])
  const [newFiles,            setNewFiles]            = useState<File[]>([])

  // ── Load logged-in user ──────────────────────────────────────────────────
  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (stored) {
      const u = JSON.parse(stored)
      setLoggedInUser({
        id:            u.id,
        user_name:     u.user_name,
        department:    u.department || u.department_name,
        department_id: u.department_id,
        role_name:     u.role_details?.role_name || u.individual_role || u.department_role || '',
        permissions:   u.permissions,
        individual_role: u.individual_role,
      })
    }
  }, [])

  useEffect(() => { fetchUsers(); fetchDepartments(); fetchProjects(); fetchClients(); fetchAccounts() }, [])
  useEffect(() => { if (id) fetchImprest() }, [id])

  const fetchUsers = async () => {
    try { const r = await axios.get(`${API_BASE_URL}/users/users/`); setUsers(r.data) }
    catch { showAlert('Failed to load users', 'warning') }
  }
  const fetchDepartments = async () => {
    try { const r = await axios.get(`${API_BASE_URL}/department/departments/`); setDepartments(r.data) }
    catch { showAlert('Failed to load departments', 'warning') }
  }
  const fetchProjects = async () => {
    try { const r = await axios.get(`${API_BASE_URL}/project/projects-list/`); setProjects(r.data) }
    catch { showAlert('Failed to load projects', 'warning') }
  }

  // ✅ FIX: Dedup by Account (same as create form)
  const fetchClients = async () => {
    try {
      const r = await axios.get(`${API_BASE_URL}/client/clients-list/`)
      const uniqueClients = Array.from(
        new Map(
          r.data.map((item: any) => [item.Account, item])
        ).values()
      ) as Client[]
      setClients(uniqueClients)
    } catch {
      showAlert('Failed to load clients', 'warning')
    }
  }

  const fetchAccounts = async () => {
    try { const r = await axios.get(`${API_BASE_URL}/account/accounts-list/`); setAccounts(r.data) }
    catch { showAlert('Failed to load accounts', 'warning') }
  }

  const fetchImprest = async () => {
    try {
      const res  = await axios.get(`${API_BASE_URL}/imprest/${id}/`)
      const data = res.data
      console.log(data);
console.log('requestLines', data.request_lines)
console.log('clients', clients.slice(0, 5))
      setFormData({
        imprestNumber: data.request_no   || '',
        userRequester: data.user_requested || '',
        status:        data.status        || '',
        userEntered:   data.user_entered  || '',
        project:       data.project       || '',
        department: data.department ? String(data.department) : '',
        purpose:       data.purpose       || '',
      })

      setRequestLines(
        (data.request_lines || []).map((line: any, idx: number) => ({
          breakdown_id:     line.breakdown_id,
          srNo:             String(idx + 1),
          debtor_code:      line.debtor_code  || '',
          debtor_name:      line.debtor_name  || '',
          description:      line.description  || '',
          gl_account:       line.gl_account   || '',
          account_name:     line.account_name || '',
          estimated_amount: line.estimated_amount?.toString() || '',
          approved_amount:
            line.approved_amount !== undefined &&
            line.approved_amount !== null &&
            String(line.approved_amount).trim() !== ''
              ? line.approved_amount.toString()
              : (line.estimated_amount?.toString() || ''),
          spent_amount: line.spent_amount?.toString() || '',
          supplier_no:      line.supplier_no  || '',
        }))
      )
      setExistingAttachments(data.attachments || [])
      
    } catch (err) {
      console.error('Error fetching imprest', err)
      showAlert('Failed to load imprest data', 'error')
    } finally {
      setLoading(false)
    }
  }

  const showAlert = (message: string, severity: 'success' | 'error' | 'info' | 'warning') =>
    setAlert({ open: true, message, severity })
  const handleCloseAlert = () => setAlert((p) => ({ ...p, open: false }))

  const handleFormChange = (field: string, value: string | number) =>
    setFormData((p) => ({ ...p, [field]: value }))

  // ── Update a single field on a row (functional update = no stale-state races) ──
  const handleRowChange = (index: number, field: string, value: string | number) => {
    setRequestLines((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  const handleRowMultiChange = (index: number, changes: Partial<RequestLine>) => {
    setRequestLines((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], ...changes }
      return updated
    })
  }

  // ── Add a fresh blank row ─────────────────────────────────────────────────
  const addRow = () =>
    setRequestLines((p) => [
      ...p,
      {
        srNo: String(p.length + 1),
        debtor_code: '',
        debtor_name: '',
        description: '',
        gl_account: '',
        account_name: '',
        estimated_amount: '',
        approved_amount: '',
        spent_amount: '',
        supplier_no: '',
      },
    ])

  const handleDeleteLine = (index: number) =>
    setRequestLines(requestLines.filter((_, i) => i !== index))

  // ── File handling ────────────────────────────────────────────────────────
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) setNewFiles((p) => [...p, ...Array.from(e.target.files!)])
  }
  const handleFileDelete    = (i: number) => setNewFiles((p) => p.filter((_, idx) => idx !== i))
  const handleDeleteAllFiles = ()         => setNewFiles([])

  const handleDeleteExistingAttachment = async (attachmentId: number) => {
    if (!window.confirm('Delete this attachment?')) return
    try {
      await axios.delete(`${API_BASE_URL}/imprest/attachments/${attachmentId}/`)
      setExistingAttachments((p) => p.filter((a) => a.attachment_id !== attachmentId))
      showAlert('Attachment deleted', 'success')
    } catch { showAlert('Failed to delete attachment', 'error') }
  }

  const getBlankApprovedAmountLines = () =>
    requestLines.filter(
      (line) => line.approved_amount === undefined ||
        line.approved_amount === null ||
        String(line.approved_amount).trim() === ''
    )

  console.log(requestLines);
  // ── Build request payload ────────────────────────────────────────────────
  const buildPayload = (statusOverride?: string) => ({
    
    user_requested: formData.userRequester,
    user_entered:   loggedInUser?.id || 1,
    created_by:     loggedInUser?.id || 1,
    department:     formData.department,
    project:        formData.project,
    purpose:        formData.purpose,
    status:         statusOverride ?? formData.status,
    request_lines:  requestLines.map((line) => ({
      breakdown_id:     line.breakdown_id,
      debtor_code:      line.debtor_code,
      debtor_name:      line.debtor_name,
      description:      line.description,
      gl_account:       line.gl_account,
      expense_head:     line.gl_account,
      account_name:     line.account_name,
      estimated_amount: parseFloat(line.estimated_amount || '0'),
      approved_amount:  line.approved_amount ? parseFloat(line.approved_amount) : null,
      spent_amount:     line.spent_amount    ? parseFloat(line.spent_amount)    : null,
      supplier_no:      line.supplier_no,
    })),
  })

  // ── Save (keep current status) ───────────────────────────────────────────
  const handleSave = async () => {
    try {
      setSaving(true)
      await axios.put(`${API_BASE_URL}/imprest/${id}/`, buildPayload())
      if (newFiles.length > 0) await uploadAttachments()
      showAlert('Imprest updated successfully!', 'success')
      setTimeout(() => router.push(`/imprest/view/${id}`), 1500)
    } catch (error: any) {
      console.error('Update failed', error)
      showAlert(error.response?.data?.detail || 'Failed to update imprest', 'error')
    } finally {
      setSaving(false)
    }
  }

  // ── Status transition ────────────────────────────────────────────────────
  const handleStatusUpdate = async (newStatus: string) => {
    const blankApprovedLines = getBlankApprovedAmountLines()
    if (blankApprovedLines.length > 0) {
      const lineNos = blankApprovedLines.map((l) => l.srNo).join(', ')
      showAlert(`Approved Amount cannot be blank (Line ${lineNos})`, 'warning')
      return
    }
    try {
      
      setSaving(true)
      await axios.put(`${API_BASE_URL}/imprest/${id}/`, buildPayload(newStatus))
      setFormData((p) => ({ ...p, status: newStatus }))
      showAlert(`Status updated to ${newStatus}`, 'success')
      setTimeout(() => router.push(`/imprest/view/${id}`), 1200)
    } catch (error) {
      console.error(error)
      showAlert('Status update failed', 'error')
    } finally {
      setSaving(false)
    }
  }

  const uploadAttachments = async () => {
    try {
      const fd = new FormData()
      newFiles.forEach((file) => fd.append('files', file))
      fd.append('attachment_type', 'Support')
      await axios.post(`${API_BASE_URL}/imprest/${id}/upload-multiple-attachments/`, fd)
    } catch { showAlert('Failed to upload attachments', 'warning') }
  }

  // ── Helper fns ───────────────────────────────────────────────────────────
  const getUserDisplayName = (user: User) => {
    if (user.user_name) return user.user_name
    if (user.name)      return user.name
    if (user.first_name && user.last_name) return `${user.first_name} ${user.last_name}`
    return user.username || `User ${user.id}`
  }
  const getProjectId   = (p: Project)    => p.ProjectLink ?? p.id ?? 0
  const getProjectName = (p: Project)    => p.ProjectName ?? p.project_name ?? p.name ?? `Project ${p.id}`

  // ── Role-based logic ─────────────────────────────────────────────────────
  const role = loggedInUser?.role_name || ''
  const isAdmin          = role === 'Admin' && String(loggedInUser?.department || '').toLowerCase() === 'admin'
  const isViewer         = role === 'Viewer'
  const isHOD            = role === 'Manager' || role === 'Director'  
  const isFinanceManager = role === 'Finance Manager' || isAdmin
  const isFinanceDepartmentManager = role === 'Manager' && String(loggedInUser?.department || '').toLowerCase() === 'finance'
  const isOwner          = loggedInUser?.id === (formData.userRequester as number)

  const currentStatus = formData.status
  const canApproveFinance = isFinanceManager || isFinanceDepartmentManager

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
      <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />

      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        <Header />

        <Box sx={{ flexGrow: 1, overflow: 'auto', p: 3 }}>
          <Breadcrumbs separator={<NavigateNextIcon fontSize="small" />} sx={{ mb: 2 }}>
            <Link
              underline="hover"
              sx={{ cursor: 'pointer', fontSize: '0.875rem' }}
              onClick={() => router.push('/imprest')}
            >
              Imprest
            </Link>
            <Typography fontSize="0.875rem">Edit Imprest</Typography>
          </Breadcrumbs>

          <Paper sx={{ p: 4, borderRadius: 2 }}>
            {/* ── Header Row ── */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
              <Typography variant="h5" sx={{ fontWeight: 600 }}>
                Edit Imprest
              </Typography>
              {formData.status && (
                <Box
                  sx={{
                    px: 2, py: 0.5, borderRadius: 2,
                    bgcolor: statusBadgeColor[formData.status] || '#6B7280',
                    color: 'white', fontSize: '0.8rem', fontWeight: 600,
                  }}
                >
                  {formData.status}
                </Box>
              )}
            </Box>

            {/* ── Form Fields ── */}
            <Grid container spacing={3} mb={4}>
              <Grid item xs={12} md={4}>
                <TextField
                  label="Imprest Number" size="small" fullWidth disabled
                  value={formData.imprestNumber}
                  sx={{ bgcolor: '#F9FAFB' }}
                />
              </Grid>

              <Grid item xs={12} md={4}>
                <TextField
                  select label="User Requester *" size="small" fullWidth
                  disabled
                  value={formData.userRequester}
                  // onChange={(e) => handleFormChange('userRequester', Number(e.target.value))}
                  sx={{ bgcolor: '#F9FAFB' }}
                >
                  {users.map((u) => (
                    <MenuItem key={u.id} value={u.id}>{getUserDisplayName(u)}</MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid item xs={12} md={4}>
                <TextField
                  label="User Entered" size="small" fullWidth
                  value={loggedInUser?.user_name || ''}
                  disabled
                  sx={{ bgcolor: '#F9FAFB' }}
                />
              </Grid>

              <Grid item xs={12} md={4}>
                <TextField
                  select label="Project *" size="small" fullWidth
                  value={formData.project}
                  disabled
                  onChange={(e) => handleFormChange('project', Number(e.target.value))}
                  sx={{ bgcolor: '#F9FAFB' }}
                >
                  {projects.map((p) => (
                    <MenuItem key={getProjectId(p)} value={getProjectId(p)}>{getProjectName(p)}</MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid item xs={12} md={4}>
                 <TextField
                  label="Department" size="small" fullWidth
                  value={formData.department}
                  disabled
                  sx={{ bgcolor: '#F9FAFB' }}
                />
              </Grid>

              <Grid item xs={12}>
                <TextField
                  label="Purpose *" multiline rows={3} fullWidth
                  value={formData.purpose}
                  onChange={(e) => handleFormChange('purpose', e.target.value)}
                  sx={{ bgcolor: '#F9FAFB' }}
                />
              </Grid>
            </Grid>

            {/* ── Existing Attachments ── */}
            {existingAttachments.length > 0 && (
              <Box sx={{ mb: 4 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
                  Existing Attachments
                </Typography>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                  {existingAttachments.map((file) => (
                    <Box
                      key={file.attachment_id}
                      sx={{
                        position: 'relative', width: 120, height: 120,
                        border: '1px solid #E5E7EB', borderRadius: 2, p: 2,
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', bgcolor: 'white',
                      }}
                    >
                      <UploadIcon sx={{ fontSize: 40, color: '#FF6B35', mb: 1 }} />
                      <Typography variant="caption" sx={{ textAlign: 'center', wordBreak: 'break-all', fontSize: '0.7rem', color: '#6B7280' }}>
                        {file.file_name.length > 15 ? file.file_name.substring(0, 12) + '...' : file.file_name}
                      </Typography>
                      <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#9CA3AF', mt: 0.5 }}>
                        {(file.file_size / 1024).toFixed(2)} KB
                      </Typography>
                      <IconButton
                        size="small" onClick={() => handleDeleteExistingAttachment(file.attachment_id)}
                        sx={{ position: 'absolute', top: 4, right: 4, bgcolor: 'white', boxShadow: 1, width: 20, height: 20, '&:hover': { bgcolor: '#FEE2E2' } }}
                      >
                        <CloseIcon sx={{ fontSize: 14, color: '#6B7280' }} />
                      </IconButton>
                    </Box>
                  ))}
                </Box>
              </Box>
            )}

            {/* ── Upload New Documents ── */}
            <Box sx={{ mb: 4 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
                Upload New Documents
              </Typography>
              {newFiles.length === 0 ? (
                <Box sx={{ border: '2px dashed #E5E7EB', borderRadius: 2, p: 4, textAlign: 'center', bgcolor: '#FAFAFA' }}>
                  <input accept="*/*" style={{ display: 'none' }} id="file-upload" type="file" multiple onChange={handleFileUpload} />
                  <label htmlFor="file-upload">
                    <Button component="span" sx={{ textTransform: 'none', color: '#6B7280', fontWeight: 500 }}>
                      <UploadIcon sx={{ mr: 1 }} /> Click to upload documents
                    </Button>
                  </label>
                </Box>
              ) : (
                <Box>
                  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                    {newFiles.map((file, index) => (
                      <Box
                        key={index}
                        sx={{
                          position: 'relative', width: 120, height: 120,
                          border: '1px solid #E5E7EB', borderRadius: 2, p: 2,
                          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', bgcolor: 'white',
                        }}
                      >
                        <UploadIcon sx={{ fontSize: 40, color: '#FF6B35', mb: 1 }} />
                        <Typography variant="caption" sx={{ textAlign: 'center', wordBreak: 'break-all', fontSize: '0.7rem', color: '#6B7280' }}>
                          {file.name.length > 15 ? file.name.substring(0, 12) + '...' : file.name}
                        </Typography>
                        <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#9CA3AF', mt: 0.5 }}>
                          {(file.size / 1024).toFixed(2)} KB
                        </Typography>
                        <IconButton
                          size="small" onClick={() => handleFileDelete(index)}
                          sx={{ position: 'absolute', top: 4, right: 4, bgcolor: 'white', boxShadow: 1, width: 20, height: 20, '&:hover': { bgcolor: '#FEE2E2' } }}
                        >
                          <CloseIcon sx={{ fontSize: 14, color: '#6B7280' }} />
                        </IconButton>
                      </Box>
                    ))}
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" sx={{ color: '#6B7280' }}>
                      {newFiles.length} new file(s) ready to upload
                    </Typography>
                    <Button size="small" onClick={handleDeleteAllFiles}
                      sx={{ textTransform: 'none', color: '#6B7280', border: '1px solid #E5E7EB', px: 2 }}>
                      Delete All
                    </Button>
                  </Box>
                </Box>
              )}
            </Box>

            {/* ── Request Lines ── */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Typography fontWeight={600}>Request Lines</Typography>
              <Button
                size="small"
                variant="outlined"
                onClick={addRow}
                sx={{ textTransform: 'none', color: '#FF6B35', borderColor: '#FF6B35' }}
              >
                + Add Row
              </Button>
            </Box>

            <TableContainer sx={{ border: '1px solid #E5E7EB', borderRadius: 2, overflowX: 'auto' }}>
              <Table sx={{ minWidth: 1200 }} size="small">
                <TableHead sx={{ bgcolor: '#F9FAFB' }}>
                  <TableRow>
                    {['Sr No', 'Debtor Code', 'Debtor Name', 'Description', 'GL Account', 'Account Name', 'Est. Amt', 'Appr. Amt', 'Spent Amt', 'Supplier', 'Action'].map((h) => (
                      <TableCell key={h} sx={{ fontWeight: 600, fontSize: '0.75rem', color: '#6B7280', py: 1.5 }}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>

                <TableBody>
                  {requestLines.map((row, i) => (
                    <TableRow key={i}>
                      <TableCell sx={{ fontWeight: 500 }}>{row.srNo}</TableCell>

                      {/* ✅ Debtor Code — uses Account field, auto-fills Debtor Name */}
                      <TableCell sx={{ minWidth: 180, px: 1 }}>
                        <Autocomplete
                          size="small"
                          fullWidth
                          options={clients}
                          filterOptions={(opts, s) => {
                            const q = s.inputValue.toLowerCase()
                            return opts.filter(
                              (o) =>
                                o.Account.toString().includes(q) ||
                                o.Name.toLowerCase().includes(q)
                            )
                          }}
                          getOptionLabel={(o) => `${o.Account}`}
                          isOptionEqualToValue={(option, value) =>
                            String(option.Account) === String(value.Account)
                          }
                          value={
                              clients.find(
                                c => String(c.Account) === String(row.debtor_code)
                              ) || null
                            }
                            onChange={(_, val) => {
                            handleRowMultiChange(i, {
                              debtor_code: val?.Account || '',
                              debtor_name: val?.Name || '',
                            })
                          }}
                          renderInput={(params) => (
                            <TextField {...params} placeholder="Search" sx={fixedField} />
                          )}
                        />
                      </TableCell>

                      {/* ✅ Debtor Name — auto-fills Debtor Code */}
                      <TableCell sx={{ minWidth: 200, px: 1 }}>
                        <Autocomplete
                          size="small"
                          fullWidth
                          options={clients}
                          filterOptions={(opts, s) => {
                            const q = s.inputValue.toLowerCase()
                            return opts.filter(
                              (o) =>
                                o.Name.toLowerCase().includes(q) ||
                                o.Account.toString().includes(q)
                            )
                          }}
                          getOptionLabel={(o) => o.Name}
                         isOptionEqualToValue={(option, value) =>
                            String(option.Account) === String(value.Account)
                          }
                          renderOption={(props, option) => (
                            <li {...props} key={option.Account}>
                              {option.Name}
                            </li>
                          )}
                          value={
                            clients.find(
                                (c) => String(c.Account).trim() === String(row.debtor_code).trim()
                            ) || null
                          }
                          onChange={(_, val) => {
                            handleRowMultiChange(i, {
                              debtor_code: val?.Account || '',
                              debtor_name: val?.Name || '',
                            })
                          }}
                          renderInput={(params) => (
                            <TextField {...params} placeholder="Search" sx={tableFieldStyle} />
                          )}
                        />
                      </TableCell>

                      {/* Description */}
                      <TableCell sx={{ px: 1 }}>
                        <TextField
                          size="small" value={row.description}
                          onChange={(e) => handleRowChange(i, 'description', e.target.value)}
                          sx={fixedField}
                        />
                      </TableCell>

                      {/* ✅ GL Account — auto-fills Account Name */}
                      <TableCell sx={{ minWidth: 180, px: 1 }}>
                        <Autocomplete
                          size="small" fullWidth options={accounts}
                          filterOptions={(opts, s) => {
                            const q = s.inputValue.toLowerCase()
                            return opts.filter(
                              (o) =>
                                o.Master_Sub_Account.toLowerCase().includes(q) ||
                                o.Description.toLowerCase().includes(q)
                            )
                          }}
                          getOptionLabel={(o) => o.Master_Sub_Account}
                          isOptionEqualToValue={(option, value) =>
                            String(option.Master_Sub_Account) === String(value.Master_Sub_Account)
                          }
                          value={
                            accounts.find(
                              a => String(a.Master_Sub_Account) === String(row.gl_account)
                            ) || null
                            }
                          onChange={(_, val) => {
                            handleRowMultiChange(i, {
                              gl_account: val?.Master_Sub_Account || '',
                              account_name: val?.Description || '',
                            })
                          }}
                          renderInput={(params) => (
                            <TextField {...params} placeholder="Search" sx={fixedField} />
                          )}
                        />
                      </TableCell>

                      {/* ✅ Account Name — auto-fills GL Account */}
                      <TableCell sx={{ minWidth: 180, px: 1 }}>
                        <Autocomplete
                          size="small" fullWidth options={accounts}
                          filterOptions={(opts, s) => {
                            const q = s.inputValue.toLowerCase()
                            return opts.filter(
                              (o) =>
                                o.Description.toLowerCase().includes(q) ||
                                o.Master_Sub_Account.toLowerCase().includes(q)
                            )
                          }}
                          getOptionLabel={(o) => o.Description}
                          isOptionEqualToValue={(option, value) =>
                            String(option.Master_Sub_Account) === String(value.Master_Sub_Account)
                          }
                          value={
                            accounts.find(
                              a => String(a.Master_Sub_Account) === String(row.gl_account)
                            ) || null
                            }
                          onChange={(_, val) => {
                            handleRowMultiChange(i, {
                              gl_account: val?.Master_Sub_Account || '',
                              account_name: val?.Description || '',
                            })
                          }}
                          renderInput={(params) => (
                            <TextField {...params} placeholder="Search" sx={fixedField} />
                          )}
                        />
                      </TableCell>

                      {/* Amounts */}
                      {(['estimated_amount', 'approved_amount', 'spent_amount'] as const).map((field) => (
                        <TableCell key={field} sx={{ minWidth: 130, px: 1 }}>
                          <TextField
                            size="small" type="number"
                            required={field === 'approved_amount'}
                            value={(row as any)[field] || ''}
                            onChange={(e) => handleRowChange(i, field, e.target.value)}
                            sx={{ ...fixedField, minWidth: 130, width: '100%' }}
                          />
                        </TableCell>
                      ))}

                      {/* Supplier */}
                      <TableCell>
                        <TextField
                          size="small" value={row.supplier_no}
                          onChange={(e) => handleRowChange(i, 'supplier_no', e.target.value)}
                          sx={fixedField}
                        />
                      </TableCell>

                      <TableCell align="center">
                        <IconButton size="small" onClick={() => handleDeleteLine(i)} color="error">
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            {/* ── Action Buttons ── */}
            {!isViewer && (
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 4, flexWrap: 'wrap' }}>

                {currentStatus === 'Draft' && (isOwner || isAdmin) && (
                  <>
                    <Button
                      variant="outlined"
                      onClick={handleSave}
                      disabled={saving}
                      sx={{ textTransform: 'none', color: '#FF6B35', borderColor: '#FF6B35' }}
                    >
                      {saving ? 'Saving...' : 'Save Draft'}
                    </Button>
                    <Button
                      variant="contained"
                      sx={{ textTransform: 'none', bgcolor: '#FF9800', '&:hover': { bgcolor: '#e68900' } }}
                      onClick={() => handleStatusUpdate('Submitted')}
                      disabled={saving}
                    >
                      Submit to HOD
                    </Button>
                  </>
                )}

                {currentStatus === 'Submitted' && (isHOD || isAdmin) && (
                  <>
                    <Button
                      variant="contained" color="error"
                      sx={{ textTransform: 'none' }}
                      onClick={() => handleStatusUpdate('HODRejected')}
                      disabled={saving}
                    >
                      HOD Reject
                    </Button>
                    <Button
                      variant="contained"
                      sx={{ textTransform: 'none', bgcolor: '#4CAF50', '&:hover': { bgcolor: '#388E3C' } }}
                      onClick={() => handleStatusUpdate('HODApproved')}
                      disabled={saving}
                    >
                      HOD Approve
                    </Button>
                  </>
                )}

                {currentStatus === 'HODApproved' && canApproveFinance && (
                  <>
                    <Button
                      variant="contained" color="error"
                      sx={{ textTransform: 'none' }}
                      onClick={() => handleStatusUpdate('FinanceRejected')}
                      disabled={saving}
                    >
                      Finance Reject
                    </Button>
                    <Button
                      variant="contained"
                      sx={{ textTransform: 'none', bgcolor: '#1976D2', '&:hover': { bgcolor: '#1565C0' } }}
                      onClick={() => handleStatusUpdate('FinanceApproved')}
                      disabled={saving}
                    >
                      Finance Approve
                    </Button>
                  </>
                )}

                {currentStatus === 'FinanceApproved' && (isAdmin || isFinanceManager) && (
                  <Button
                    variant="contained"
                    sx={{ textTransform: 'none', bgcolor: '#1976D2', '&:hover': { bgcolor: '#1565C0' } }}
                    onClick={() => handleStatusUpdate('Completed')}
                    disabled={saving}
                  >
                    Mark Completed
                  </Button>
                )}

                {['HODRejected', 'FinanceRejected'].includes(currentStatus) && (isOwner || isAdmin) && (
                  <Button
                    variant="outlined" color="error"
                    sx={{ textTransform: 'none' }}
                    onClick={() => handleStatusUpdate('Cancelled')}
                    disabled={saving}
                  >
                    Cancel Request
                  </Button>
                )}

                <Button
                  variant="outlined"
                  onClick={() => router.back()}
                  sx={{ textTransform: 'none' }}
                >
                  Back
                </Button>
              </Box>
            )}

            {isViewer && (
              <Box sx={{ mt: 4, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                <Typography variant="caption" sx={{ color: '#9CA3AF', alignSelf: 'center' }}>
                  You have view-only access.
                </Typography>
                <Button variant="outlined" onClick={() => router.back()} sx={{ textTransform: 'none' }}>
                  Back
                </Button>
              </Box>
            )}
          </Paper>
        </Box>
      </Box>

      <Snackbar open={alert.open} autoHideDuration={6000} onClose={handleCloseAlert} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Alert onClose={handleCloseAlert} severity={alert.severity} sx={{ width: '100%' }}>
          {alert.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}