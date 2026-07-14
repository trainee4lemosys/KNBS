'use client'

import React, { useState, useEffect } from 'react'
import {
  Box,
  Paper,
  Typography,
  TextField,
  MenuItem,
  Button,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Breadcrumbs,
  Link,
  CircularProgress,
  Alert,
  Snackbar,
  Autocomplete,
} from '@mui/material'
import {
  CloudUpload as UploadIcon,
  Delete as DeleteIcon,
  NavigateNext as NavigateNextIcon,
  Close as CloseIcon,
} from '@mui/icons-material'
import Sidebar from '../main/Sidebar'
import Header from '../main/Header'
import axios from 'axios'
import { useRouter } from 'next/navigation'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL

// ─────────────────────────────────────────────────────────────
// INTERFACES
// ─────────────────────────────────────────────────────────────

interface RequestLine {
  debtor_code?: number
  debtor_name?: string
  description: string
  gl_account: string
  account_name: string
  estimated_amount: string
  supplier_no: string
}

interface User {
  id: number
  user_name?: string
  name?: string
  first_name?: string
  last_name?: string
  department?: string
}

interface Department {
  department_id?: number
  id?: number
  department_name: string
}

interface Project {
  id?: number
  ProjectLink?: number
  project_name?: string
  ProjectName?: string
  name?: string
}

interface Client {
  Account: number
  DCLink: number
  Name: string
}

interface Account {
  Master_Sub_Account: string
  Description: string
}

interface LoggedInUser {
  id: number
  user_name: string
  department: string        // department NAME (string) — not ID
  department_id: number
  role_name: string
  individual_role?: string  // 'User' | 'Manager' | ''
  department_role?: string  // 'User' | 'Manager' | ''
  permissions: {
    can_create_imprest: boolean
  }
}

// ─────────────────────────────────────────────────────────────
// ACCESS LEVEL HELPER
// General rule: department_role takes precedence over individual_role
// ─────────────────────────────────────────────────────────────

type AccessLevel = {
  canSelectUser: boolean   // User Requested field editable?
  canSelectDept: boolean   // Department field editable?
  filterByDept: boolean    // Show only own-dept users in dropdown?
}

const getAccessLevel = (user: LoggedInUser | null): AccessLevel => {
  // Default: locked everything
  const locked: AccessLevel = { canSelectUser: false, canSelectDept: false, filterByDept: true }

  if (!user) return locked

  const dept        = (user.department || '').trim().toLowerCase()
  const isAdminMgmt = dept === 'admin' || dept === 'management'
  const isAdmin    = user.role_name === 'Admin'
  const isFinance   = dept === 'finance'

  // Department role takes precedence if non-empty
  // const deptRole = (user.department_role || '').trim()   // 'User' | 'Manager' | ''
  // const indRole  = (user.individual_role  || '').trim()  // 'User' | 'Manager' | ''
  const role = user.role_name

  // ── Row 8 & 9: Admin or Management ──────────────────────────
  // Individual or Department role — full access, can select any user & any dept
  if (isAdminMgmt && (role === 'Admin' || role === 'Manager')) {
    return { canSelectUser: true, canSelectDept: true, filterByDept: false }
  }

  if (!isFinance && (role === 'Manager' || role === 'Admin')) {
    return { canSelectUser: true, canSelectDept: false, filterByDept: true }
  }

  if(isAdmin) {
    return { canSelectUser: true, canSelectDept: true, filterByDept: false }
  }


  // ── Row 5: Finance + Manager (dept role OR individual role) ──
  // Can view/enter all users and departments
  if (isFinance && role === 'Manager') {
    return { canSelectUser: true, canSelectDept: true, filterByDept: false }
  }

  // ── Row 4: Finance + Department: User ───────────────────────
  // Can select user from own dept, dept locked
  if (isFinance && role === 'User') {
    return { canSelectUser: false, canSelectDept: false, filterByDept: true }
  }

  // ── Row 3: Finance + Individual: User (no dept role) ────────
  // Locked to own user and own dept
  // if (isFinance && indRole === 'User' && !deptRole) {
  //   return { canSelectUser: false, canSelectDept: false, filterByDept: true }
  // }

  // ── Row 2: Non-finance + Individual: Manager (no dept role) ─
  // Can select user from own dept, dept locked
  if (!isFinance && (role === 'Manager' || role === 'Admin')) {
    return { canSelectUser: true, canSelectDept: false, filterByDept: true }
  }

  // ── Row 6: Non-finance + Department: User ───────────────────
  // Can select user from own dept, dept locked
  if (!isFinance && role === 'User') {
    return { canSelectUser: false, canSelectDept: false, filterByDept: true }
  }

  // ── Row 7: Non-finance + Department: Manager ────────────────
  // Can select user from own dept, dept locked
  // if (!isFinance && deptRole === 'Manager') {
  //   return { canSelectUser: true, canSelectDept: false, filterByDept: true }
  // }

  // ── Row 1: Individual: User, any non-special dept ───────────
  // Locked to own user and own dept
  return locked
}

// ─────────────────────────────────────────────────────────────
// STYLE HELPERS
// ─────────────────────────────────────────────────────────────

const fixedField = {
  width: '100%',
  '& .MuiOutlinedInput-root': { minHeight: 48, alignItems: 'start' },
  '& input': { padding: '12px', fontSize: '14px' },
}

const tableFieldStyle = {
  width: '100%',
  '& .MuiOutlinedInput-root': { minHeight: 48 },
  '& input': { padding: '12px', fontSize: '14px' },
}

// ─────────────────────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────────────────────

export default function ImprestDetailsPage() {
  const router = useRouter()

  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const [requestLines,  setRequestLines]  = useState<RequestLine[]>([])
  const [selectedMenu,  setSelectedMenu]  = useState('Imprest')
  const [submitLoading, setSubmitLoading] = useState(false)
  const [loggedInUser,  setLoggedInUser]  = useState<LoggedInUser | null>(null)
  const [hasActiveImprest, setHasActiveImprest] = useState(false)
  const [activeImprestMessage, setActiveImprestMessage] = useState('')

  const [alert, setAlert] = useState<{
    open: boolean; message: string; severity: 'success' | 'error' | 'info' | 'warning'
  }>({ open: false, message: '', severity: 'success' })

  // Dropdown data
  const [users,       setUsers]       = useState<User[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [projects,    setProjects]    = useState<Project[]>([])
  const [clients,     setClients]     = useState<Client[]>([])
  const [accounts,    setAccounts]    = useState<Account[]>([])

  // Form fields
  const [userRequester, setUserRequester] = useState<number | ''>('')
  const [project, setProject] = useState<string | ''>('');

  // FIX: department is now a STRING (name), not an ID
  const [department, setDepartment] = useState<string>('')

  const [purpose, setPurpose] = useState('')

  // ── Load logged-in user (single useEffect — no duplicate) ──
  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (!stored) return
    const u = JSON.parse(stored)

    const userObj: LoggedInUser = {
      id:              u.id,
      user_name:       u.user_name,
      department:      u.department       || '',
      department_id:   u.department_id    || u.department?.id || 0,
      role_name:       u.role_details?.role_name || u.department_role || '',
      individual_role: u.individual_role  || '',
      department_role: u.department_role  || '',
      permissions:     u.permissions      || {},
    }

    setLoggedInUser(userObj)

    // FIX: Set department as the NAME string, not an ID
    setDepartment(userObj.department)
     setUserRequester(userObj.id)   
  }, [])

  // ── Fetch reference data ────────────────────────────────────
  useEffect(() => {
    fetchUsers()
    fetchDepartments()
    fetchProjects()
    fetchClients()
    fetchAccounts()
  }, [])

  useEffect(() => {
    if (userRequester) {
      checkActiveImprest(Number(userRequester))
    } else if (loggedInUser?.id) {
      checkActiveImprest(loggedInUser.id)
    }
  }, [userRequester, loggedInUser])

  useEffect(() => {
    if (!userRequester) return

    const selectedUser = users.find((u) => Number(u.id) === Number(userRequester))
    if (selectedUser?.department) {
      setDepartment(selectedUser.department)
      return
    }

    if (loggedInUser && Number(userRequester) === Number(loggedInUser.id)) {
      setDepartment(loggedInUser.department)
    }
  }, [userRequester, users, loggedInUser])

  const fetchUsers = async () => {
    try {
      const r = await axios.get(`${API_BASE_URL}/users/users/`)
      setUsers(r.data)
    } catch { showAlert('Failed to load users', 'warning') }
  }

  const fetchDepartments = async () => {
    try {
      const r = await axios.get(`${API_BASE_URL}/department/departments/`)
      setDepartments(r.data)
    } catch { showAlert('Failed to load departments', 'warning') }
  }

  const fetchProjects = async () => {
    try {
      const r = await axios.get(`${API_BASE_URL}/project/projects-list/`)
      setProjects(r.data)
    } catch { showAlert('Failed to load projects', 'warning') }
  }

  const fetchClients = async () => {
    try {
      const r = await axios.get(`${API_BASE_URL}/client/clients-list/`)
      setClients(r.data)
    } catch { showAlert('Failed to load clients', 'warning') }
  }

  const fetchAccounts = async () => {
    try {
      const r = await axios.get(`${API_BASE_URL}/account/accounts-list/`)
      setAccounts(r.data)
    } catch { showAlert('Failed to load accounts', 'warning') }
  }

  const checkActiveImprest = async (userId: number) => {
    try {
      const r = await axios.get(`${API_BASE_URL}/imprest/`)
      const data = r.data || []
      const active = data.find((item: any) =>
        Number(item.user_requested) === Number(userId) &&
        !['Completed', 'Cancelled', 'HODRejected', 'FinanceRejected'].includes(item.status)
      )
      if (active) {
        setHasActiveImprest(true)
        setActiveImprestMessage(
          `Cannot create new request: active imprest ${active.request_no || ''} is ${active.status}. Complete it first.`
        )
      } else {
        setHasActiveImprest(false)
        setActiveImprestMessage('')
      }
    } catch (error) {
      console.error('Failed to check active imprest:', error)
      setHasActiveImprest(false)
      setActiveImprestMessage('')
    }
  }

  const showAlert = (message: string, severity: 'success' | 'error' | 'info' | 'warning') =>
    setAlert({ open: true, message, severity })

  const handleCloseAlert = () => setAlert((p) => ({ ...p, open: false }))

  // ── Access level (computed from loggedInUser) ───────────────
  const access = getAccessLevel(loggedInUser)

  // ── Filtered users based on access level ───────────────────
  const filteredUsers = users.filter((u: User) => {
    if (!loggedInUser) return false
    if (!access.filterByDept) return true  // all users visible

    // // Only show users from same department
    // return (
    //   (u.department || '').trim().toLowerCase() ===
    //   (loggedInUser.department || '').trim().toLowerCase()
    // )
    const match = (u.department || '').trim().toLowerCase() ===
                (loggedInUser.department || '').trim().toLowerCase()

  return match || u.id === loggedInUser.id   // ← YEH ADD KARO
  })

  // ── Department dropdown list ────────────────────────────────
  // If canSelectDept = true → show all departments
  // Otherwise → field is disabled, just show own dept
  const departmentOptions: Department[] =
    access.canSelectDept ? departments : []

  // ── File handling ───────────────────────────────────────────
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) setUploadedFiles((p) => [...p, ...Array.from(e.target.files!)])
  }
  const handleFileDelete = (i: number) => setUploadedFiles((p) => p.filter((_, idx) => idx !== i))
  const handleDeleteAll  = ()           => setUploadedFiles([])

  // ── Lines ───────────────────────────────────────────────────
  const handleAddLine = () =>
    setRequestLines((p) => [
      ...p,
      { debtor_code: undefined, debtor_name: '', description: '', gl_account: '', account_name: '', estimated_amount: '', supplier_no: '' },
    ])

  const handleDeleteLine = (i: number) => setRequestLines((p) => p.filter((_, idx) => idx !== i))

  const updateLineValue = (index: number, field: keyof RequestLine, value: string | number) =>
    setRequestLines((p) => p.map((line, i) => (i === index ? { ...line, [field]: value } : line)))

  // ── CSV Import ──────────────────────────────────────────────
  const handleImportLines = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
      const text  = e.target?.result as string
      const rows  = text.split('\n').slice(1)
      const imported: RequestLine[] = rows
        .map((row) => {
          const cols = row.split(',')
          if (cols.length < 4) return null
          return {
            debtor_code:      Number(cols[0]),
            debtor_name:      cols[1],
            description:      cols[2],
            gl_account:       cols[3],
            account_name:     cols[4] || '',
            estimated_amount: cols[5] || '',
            supplier_no:      cols[6] || '',
          }
        })
        .filter(Boolean) as RequestLine[]
      setRequestLines((p) => [...p, ...imported])
      showAlert('CSV imported successfully', 'success')
    }
    reader.readAsText(file)
  }

  // ── Validation ──────────────────────────────────────────────
  const validateForm = () => {
    if (!userRequester)      { showAlert('Please select User Requester', 'error'); return false }
    if (hasActiveImprest)    { showAlert(activeImprestMessage || 'Selected user already has an active imprest request.', 'error'); return false }
    // if (!department.trim())  { showAlert('Department is required', 'error'); return false }
    if (!project)            { showAlert('Please select Project', 'error'); return false }
    if (!purpose.trim())     { showAlert('Please enter Purpose', 'error'); return false }
    if (requestLines.length === 0) { showAlert('Please add at least one request line', 'error'); return false }

    for (let i = 0; i < requestLines.length; i++) {
      const line = requestLines[i]
      if (!line.debtor_code)                                               { showAlert(`Select Client for line ${i + 1}`, 'error'); return false }
      if (!line.description.trim())                                        { showAlert(`Enter Description for line ${i + 1}`, 'error'); return false }
      if (!line.estimated_amount || parseFloat(line.estimated_amount) <= 0) { showAlert(`Enter valid Amount for line ${i + 1}`, 'error'); return false }
    }
    return true
  }

  // ── Submit ──────────────────────────────────────────────────
  const handleSaveDraft = ()  => {
    if (hasActiveImprest) {
      showAlert(activeImprestMessage || 'Selected user already has an active imprest request.', 'error')
      return
    }
    submitForm('Draft')
  }
  const handleSubmit    = ()  => { if (validateForm()) submitForm('Submitted') }

  const submitForm = async (formStatus: 'Draft' | 'Submitted') => {
    if (hasActiveImprest) {
      showAlert(activeImprestMessage || 'Selected user already has an active imprest request.', 'error')
      return
    }

    setSubmitLoading(true)
    try {
      const payload = {
         user_requested: Number(userRequester) || loggedInUser?.id || 1,  // ← YEH

        user_entered:   loggedInUser?.id || 1,
        created_by:     loggedInUser?.id || 1,

        // FIX: Send department NAME (string), not ID
        // Backend model: department = CharField(max_length=100)
        department: department ? department : 'Admin',

        project: project ? project : null,
        status:  formStatus,
        purpose,
        request_lines: requestLines.map((line) => ({
          debtor_code:      line.debtor_code,
          debtor_name:      line.debtor_name,
          description:      line.description,
          gl_account:       line.gl_account       || null,
          expense_head:     line.gl_account       || null,
          account_name:     line.account_name     || null,
          estimated_amount: parseFloat(line.estimated_amount),
          supplier_no:      line.supplier_no      || null,
          created_by:       loggedInUser?.id       || 1,
        })),
      }

      const res     = await axios.post(`${API_BASE_URL}/imprest/`, payload)
      const created = res.data

      if (uploadedFiles.length > 0) await uploadAttachments(created.imprest_id)

      showAlert(
        formStatus === 'Submitted'
          ? 'Imprest request submitted successfully!'
          : 'Draft saved successfully!',
        'success'
      )

      setTimeout(() => router.push('/imprest'), 1500)
    } catch (error: any) {
      console.error('Error creating imprest:', error)
      showAlert(
        error.response?.data?.detail || error.response?.data?.message || 'Failed to create imprest',
        'error'
      )
    } finally {
      setSubmitLoading(false)
    }
  }

  const uploadAttachments = async (imprestId: number) => {
    try {
      const fd = new FormData()
      uploadedFiles.forEach((file) => fd.append('files', file))
      fd.append('attachment_type', 'Support')
      await axios.post(`${API_BASE_URL}/imprest/${imprestId}/upload-multiple-attachments/`, fd)
    } catch (error) {
      console.error('Attachment upload error:', error)
      showAlert('Failed to upload attachments', 'warning')
    }
  }

  const handleCancel = () => {
    if (window.confirm('Cancel? All unsaved changes will be lost.')) router.push('/imprest')
  }

  // ── Display helpers ─────────────────────────────────────────
  const getUserDisplayName = (user: User) => {
    if (user.user_name)                    return user.user_name
    if (user.first_name && user.last_name) return `${user.first_name} ${user.last_name}`
    return user.name || `User ${user.id}`
  }

  const getProjectId   = (p: Project) => p.ProjectLink ?? p.id ?? 0
  const getProjectName = (p: Project) => p.ProjectName ?? p.project_name ?? p.name ?? `Project ${p.id}`
  const getDeptName    = (d: Department) => d.department_name

  // Total estimated
  const totalEstimated = requestLines.reduce(
    (sum, line) => sum + (parseFloat(line.estimated_amount) || 0), 0
  )

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────
  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
      <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />

      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        <Header />

        <Box sx={{ flexGrow: 1, overflow: 'auto' }}>
          <Box sx={{ p: 3 }}>

            <Breadcrumbs separator={<NavigateNextIcon fontSize="small" />} sx={{ mb: 2 }}>
              <Link
                underline="hover"
                sx={{ cursor: 'pointer', fontSize: '0.875rem', color: '#6B7280' }}
                onClick={() => router.push('/imprest')}
              >
                Imprest
              </Link>
              <Typography fontSize="0.875rem">New Request</Typography>
            </Breadcrumbs>

            <Paper elevation={0} sx={{ p: 4, borderRadius: 2, bgcolor: 'white' }}>
              <Typography variant="h5" sx={{ fontWeight: 600, mb: 4 }}>
                Create New Imprest Request
              </Typography>

              {/* ── Form Fields ── */}
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1, color: '#1A1A1A' }}>
                Add Information
              </Typography>
              <Typography variant="caption" sx={{ color: '#9CA3AF', display: 'block', mb: 3 }}>
                Fill in the required information below
              </Typography>

              <Grid container spacing={2.5} mb={4}>

                {/* Imprest Number — auto-generated */}
                <Grid item xs={12} md={4}>
                  <Typography variant="caption" sx={{ display: 'block', mb: 1, color: '#6B7280', fontWeight: 500 }}>
                    Imprest Number
                  </Typography>
                  <TextField
                    fullWidth size="small" placeholder="Auto-generated" disabled
                    sx={{ bgcolor: '#F9FAFB', '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: '#E5E7EB' } } }}
                  />
                </Grid>

                {/* User Requester */}
                <Grid item xs={12} md={4}>
                  <Typography variant="caption" sx={{ display: 'block', mb: 1, color: '#6B7280', fontWeight: 500 }}>
                    User Requester *
                  </Typography>
                  <TextField
                    select fullWidth size="small"
                    value={userRequester}
                    onChange={(e) => setUserRequester(Number(e.target.value))}
                    // ACCESS CONTROL: locked if user cannot select (e.g. Individual: User)
                    disabled={!access.canSelectUser}
                    sx={{
                      bgcolor: '#F9FAFB',
                      '& .MuiOutlinedInput-root': {
                        height: 48,
                        '& fieldset': { borderColor: '#E5E7EB' },
                      },
                      '& .MuiSelect-select': { display: 'flex', alignItems: 'center', padding: '12px 14px' },
                    }}
                  >
                    {filteredUsers.map((u) => (
                      <MenuItem key={u.id} value={u.id}>
                        {getUserDisplayName(u)}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                {/* User Entered — auto from logged-in, always disabled */}
                <Grid item xs={12} md={4}>
                  <Typography variant="caption" sx={{ display: 'block', mb: 1, color: '#6B7280', fontWeight: 500 }}>
                    User Entered
                  </Typography>
                  <TextField
                    fullWidth size="small"
                    value={loggedInUser?.user_name || ''}
                    disabled
                    sx={{
                      bgcolor: '#F9FAFB',
                      '& .MuiOutlinedInput-root': { height: 48, '& fieldset': { borderColor: '#E5E7EB' } },
                    }}
                  />
                </Grid>

                {/* Project */}
                <Grid item xs={12} md={4}>
                  <Typography variant="caption" sx={{ display: 'block', mb: 1, color: '#6B7280', fontWeight: 500 }}>
                    Project *
                  </Typography>
                  <TextField
                    select fullWidth size="small"
                    value={project}
                    onChange={(e) => {
                      console.log("Value:", e.target.value);
                      console.log("Type:", typeof e.target.value);
                      setProject((e.target.value));
                    }}
                    sx={{
                      bgcolor: '#F9FAFB',
                      '& .MuiOutlinedInput-root': { height: 48, '& fieldset': { borderColor: '#E5E7EB' } },
                      '& .MuiSelect-select': { display: 'flex', alignItems: 'center', padding: '12px 14px' },
                    }}
                  >
                    {projects.map((p) => (
                      <MenuItem key={getProjectId(p)} value={getProjectId(p)}>
                        {getProjectName(p)}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                {/* Department */}
                <Grid item xs={12} md={4}>
                  <Typography variant="caption" sx={{ display: 'block', mb: 1, color: '#6B7280', fontWeight: 500 }}>
                    Department *
                  </Typography>

                  {/*
                    ACCESS CONTROL:
                    - canSelectDept = false → disabled text field showing own dept name
                    - canSelectDept = true  → dropdown showing all departments
                    FIX: value is always department NAME (string), never an ID
                  */}
                  {access.canSelectDept ? (
                    <TextField
                      select fullWidth size="small"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      sx={{
                        bgcolor: '#F9FAFB',
                        '& .MuiOutlinedInput-root': { height: 48, '& fieldset': { borderColor: '#E5E7EB' } },
                        '& .MuiSelect-select': { display: 'flex', alignItems: 'center', padding: '12px 14px' },
                      }}
                    >
                      {departmentOptions.map((d) => (
                        <MenuItem key={getDeptName(d)} value={getDeptName(d)}>
                          {getDeptName(d)}
                        </MenuItem>
                      ))}
                    </TextField>
                  ) : (
                    <TextField
                      fullWidth size="small"
                      value={department}
                      disabled
                      sx={{
                        bgcolor: '#F9FAFB',
                        '& .MuiOutlinedInput-root': { height: 48, '& fieldset': { borderColor: '#E5E7EB' } },
                      }}
                    />
                  )}
                </Grid>

                {/* Purpose */}
                <Grid item xs={12}>
                  <Typography variant="caption" sx={{ display: 'block', mb: 1, color: '#6B7280', fontWeight: 500 }}>
                    Purpose *
                  </Typography>
                  <TextField
                    fullWidth multiline rows={6}
                    placeholder="Enter detailed purpose of the imprest request..."
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    sx={{
                      bgcolor: '#F9FAFB',
                      '& .MuiOutlinedInput-root': {
                        alignItems: 'flex-start', padding: '10px', minHeight: 160,
                        '& fieldset': { borderColor: '#E5E7EB' },
                      },
                      '& textarea': { fontSize: '14px', lineHeight: 1.6 },
                    }}
                  />
                </Grid>

              </Grid>

              {/* ── Upload Supporting Documents ── */}
              <Box sx={{ mb: 4 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2.5, color: '#1A1A1A' }}>
                  Upload Supporting Documents
                </Typography>

                {uploadedFiles.length === 0 ? (
                  <Box sx={{ border: '2px dashed #E5E7EB', borderRadius: 2, p: 4, textAlign: 'center', bgcolor: '#FAFAFA' }}>
                    <input accept="*/*" style={{ display: 'none' }} id="file-upload" type="file" multiple onChange={handleFileUpload} />
                    <label htmlFor="file-upload">
                      <Button component="span" sx={{ textTransform: 'none', color: '#6B7280', fontWeight: 500 }}>
                        <UploadIcon sx={{ mr: 1 }} />
                        Click to upload documents
                      </Button>
                    </label>
                    <Typography variant="caption" sx={{ display: 'block', mt: 1, color: '#9CA3AF' }}>
                      PDF, DOC, DOCX, JPG, PNG (Max 10MB per file)
                    </Typography>
                  </Box>
                ) : (
                  <Box>
                    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                      {uploadedFiles.map((file, index) => (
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
                        {uploadedFiles.length} file(s) ready to upload
                      </Typography>
                      <Button size="small" onClick={handleDeleteAll}
                        sx={{ textTransform: 'none', color: '#6B7280', border: '1px solid #E5E7EB', px: 2 }}>
                        Delete All
                      </Button>
                    </Box>
                  </Box>
                )}
              </Box>

              {/* ── Request Lines Table ── */}
              <Box sx={{ mb: 4 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    Request Lines *
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <input type="file" accept=".csv" hidden id="import-lines" onChange={handleImportLines} />
                    <label htmlFor="import-lines">
                      <Button component="span" variant="outlined" size="small" sx={{ textTransform: 'none' }}>
                        Import CSV
                      </Button>
                    </label>
                  </Box>
                </Box>

                <TableContainer sx={{ border: '1px solid #E5E7EB', borderRadius: 2, overflowX: 'auto' }}>
                  <Table sx={{ minWidth: 1200 }}>
                    <TableHead sx={{ bgcolor: '#F9FAFB' }}>
                      <TableRow>
                        {['Sr.', 'Debtor Code', 'Debtor Name', 'Description', 'GL Account', 'Account Name', 'Amount *', 'Supplier No.', 'Action'].map((h) => (
                          <TableCell key={h} sx={{ fontWeight: 600, color: '#6B7280', fontSize: '0.75rem', py: 1.5 }}>{h}</TableCell>
                        ))}
                      </TableRow>
                    </TableHead>

                    <TableBody>
                      {requestLines.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={9} sx={{ textAlign: 'center', py: 8 }}>
                            <Typography variant="body2" sx={{ color: '#9CA3AF', mb: 2 }}>
                              No request lines added yet
                            </Typography>
                            <Button
                              variant="contained" size="small" onClick={handleAddLine}
                              sx={{ textTransform: 'none', bgcolor: '#FF6B35', '&:hover': { bgcolor: '#FF5722' } }}
                            >
                              + Add Line
                            </Button>
                          </TableCell>
                        </TableRow>
                      ) : (
                        <>
                          {requestLines.map((line, index) => (
                            <TableRow key={index}>
                              <TableCell sx={{ fontWeight: 500 }}>{index + 1}</TableCell>

                              {/* Debtor Code */}
                              <TableCell sx={{ minWidth: 180, px: 1 }}>
                                <Autocomplete
                                  size="small" fullWidth options={clients}
                                  filterOptions={(opts, s) => {
                                    const q = s.inputValue.toLowerCase()
                                    return opts.filter((o) => o.Account.toString().includes(q) || o.Name.toLowerCase().includes(q))
                                  }}
                                  getOptionLabel={(o) => `${o.Account}`}
                                  value={clients.find((c) => c.Account === line.debtor_code) || null}
                                  onChange={(_, val) => {
                                    updateLineValue(index, 'debtor_code', val?.Account || '')
                                    updateLineValue(index, 'debtor_name', val?.Name    || '')
                                  }}
                                  renderInput={(params) => <TextField {...params} placeholder="Search" sx={fixedField} />}
                                />
                              </TableCell>

                              {/* Debtor Name */}
                              <TableCell sx={{ minWidth: 200, px: 1 }}>
                                <Autocomplete
                                  size="small" fullWidth options={clients}
                                  filterOptions={(opts, s) => {
                                    const q = s.inputValue.toLowerCase()
                                    return opts.filter((o) => o.Name.toLowerCase().includes(q) || o.DCLink.toString().includes(q))
                                  }}
                                  getOptionLabel={(o) => o.Name}
                                  value={clients.find((c) => c.Account === line.debtor_code) || null}
                                  onChange={(_, val) => {
                                    updateLineValue(index, 'debtor_code', val?.Account || '')
                                    updateLineValue(index, 'debtor_name', val?.Name    || '')
                                  }}
                                  renderInput={(params) => <TextField {...params} placeholder="Search" sx={tableFieldStyle} />}
                                />
                              </TableCell>

                              {/* Description */}
                              <TableCell sx={{ px: 1 }}>
                                <TextField
                                  size="small" value={line.description}
                                  onChange={(e) => updateLineValue(index, 'description', e.target.value)}
                                  sx={fixedField}
                                />
                              </TableCell>

                              {/* GL Account */}
                              <TableCell sx={{ minWidth: 180, px: 1 }}>
                                <Autocomplete
                                  size="small" fullWidth options={accounts}
                                  filterOptions={(opts, s) => {
                                    const q = s.inputValue.toLowerCase()
                                    return opts.filter((o) => o.Master_Sub_Account.toLowerCase().includes(q) || o.Description.toLowerCase().includes(q))
                                  }}
                                  getOptionLabel={(o) => o.Master_Sub_Account}
                                  value={accounts.find((a) => a.Master_Sub_Account === line.gl_account) || null}
                                  onChange={(_, val) => {
                                    updateLineValue(index, 'gl_account',   val?.Master_Sub_Account || '')
                                    updateLineValue(index, 'account_name', val?.Description        || '')
                                  }}
                                  renderInput={(params) => <TextField {...params} placeholder="Search" sx={fixedField} />}
                                />
                              </TableCell>

                              {/* Account Name */}
                              <TableCell sx={{ minWidth: 180, px: 1 }}>
                                <Autocomplete
                                  size="small" fullWidth options={accounts}
                                  filterOptions={(opts, s) => {
                                    const q = s.inputValue.toLowerCase()
                                    return opts.filter((o) => o.Description.toLowerCase().includes(q) || o.Master_Sub_Account.toLowerCase().includes(q))
                                  }}
                                  getOptionLabel={(o) => o.Description}
                                  value={accounts.find((a) => a.Master_Sub_Account === line.gl_account) || null}
                                  onChange={(_, val) => {
                                    updateLineValue(index, 'gl_account',   val?.Master_Sub_Account || '')
                                    updateLineValue(index, 'account_name', val?.Description        || '')
                                  }}
                                  renderInput={(params) => <TextField {...params} placeholder="Search" sx={fixedField} />}
                                />
                              </TableCell>

                              {/* Amount */}
                              <TableCell sx={{ minWidth: 140, px: 1 }}>
                                <TextField
                                  size="small" type="number" value={line.estimated_amount}
                                  onChange={(e) => updateLineValue(index, 'estimated_amount', e.target.value)}
                                  sx={{ ...fixedField, minWidth: 140, width: '100%' }}
                                />
                              </TableCell>

                              {/* Supplier */}
                              <TableCell>
                                <TextField
                                  size="small" value={line.supplier_no}
                                  onChange={(e) => updateLineValue(index, 'supplier_no', e.target.value)}
                                  sx={fixedField}
                                />
                              </TableCell>

                              <TableCell align="center">
                                <IconButton size="small" onClick={() => handleDeleteLine(index)} color="error">
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </TableCell>
                            </TableRow>
                          ))}

                          {/* Add More row */}
                          <TableRow>
                            <TableCell colSpan={9} sx={{ py: 2, textAlign: 'right', borderTop: '1px solid #E5E7EB' }}>
                              <Button
                                variant="contained" size="small" onClick={handleAddLine}
                                sx={{ textTransform: 'none', bgcolor: '#FF6B35', '&:hover': { bgcolor: '#FF5722' } }}
                              >
                                Add More Lines
                              </Button>
                            </TableCell>
                          </TableRow>
                        </>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>

              {/* ── Total Amount ── */}
              {requestLines.length > 0 && (
                <Box sx={{ mb: 4, display: 'flex', justifyContent: 'flex-end' }}>
                  <Paper elevation={1} sx={{ p: 2, minWidth: 280 }}>
                    <Typography variant="subtitle2" sx={{ color: '#6B7280', mb: 0.5 }}>
                      Total Estimated Amount
                    </Typography>
                    <Typography variant="h5" sx={{ color: '#FF6B35', fontWeight: 600 }}>
                      KES {totalEstimated.toFixed(2)}
                    </Typography>
                  </Paper>
                </Box>
              )}

              {/* ── Action Buttons ── */}
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, flexDirection: 'column' }}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                  <Button
                    variant="outlined"
                    onClick={handleCancel}
                    disabled={submitLoading}
                    sx={{ textTransform: 'none', color: '#6B7280', borderColor: '#E5E7EB', px: 4 }}
                  >
                    Cancel
                  </Button>

                  <Button
                    variant="outlined"
                    onClick={handleSaveDraft}
                    disabled={submitLoading || hasActiveImprest}
                    sx={{
                      textTransform: 'none', color: hasActiveImprest ? '#9CA3AF' : '#FF6B35',
                      borderColor: hasActiveImprest ? '#E5E7EB' : '#FF6B35', px: 4,
                      '&:hover': { bgcolor: hasActiveImprest ? '#FFF' : '#FFF5F0', borderColor: '#FF6B35' },
                    }}
                  >
                    {submitLoading ? <CircularProgress size={20} sx={{ mr: 1 }} /> : null}
                    Save Draft
                  </Button>

                  <Button
                    variant="contained"
                    onClick={handleSubmit}
                    disabled={submitLoading || hasActiveImprest}
                    sx={{
                      textTransform: 'none',
                      bgcolor: hasActiveImprest ? '#E5E7EB' : '#FF6B35',
                      color: hasActiveImprest ? '#9CA3AF' : 'white',
                      px: 4,
                      '&:hover': { bgcolor: hasActiveImprest ? '#E5E7EB' : '#FF5722' }
                    }}
                  >
                    {submitLoading ? (
                      <><CircularProgress size={20} sx={{ color: 'white', mr: 1 }} /> Submitting...</>
                    ) : 'Submit Request'}
                  </Button>
                </Box>

                {hasActiveImprest && (
                  <Alert severity="warning" sx={{ mt: 2 }}>
                    {activeImprestMessage || 'Submit is disabled because an active imprest request already exists for this user.'}
                  </Alert>
                )}
              </Box>
            </Paper>
          </Box>
        </Box>
      </Box>

      <Snackbar
        open={alert.open} autoHideDuration={6000} onClose={handleCloseAlert}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert onClose={handleCloseAlert} severity={alert.severity} sx={{ width: '100%' }}>
          {alert.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}