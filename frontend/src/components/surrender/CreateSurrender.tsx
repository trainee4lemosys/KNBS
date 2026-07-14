'use client'

import React, { useState, useEffect } from 'react'
import axios from 'axios'
import {
  Box, Paper, Typography, TextField, Grid, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Breadcrumbs,
  Link, Button, MenuItem, CircularProgress, Alert, Snackbar,
  Autocomplete, IconButton,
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

const API_BASE_URL  = process.env.NEXT_PUBLIC_API_URL
const SAGE_API_BASE = 'http://172.16.35.136:5000/freedom.core/KNBS-1/SDK/Rest'

// ─── Types ────────────────────────────────────────────────────────────────────
interface SurrenderLine {
  breakdown_id?: number
  srNo: string
  debtor_code?: number | string
  debtor_name?: string
  description: string
  gl_account: string
  account_name: string
  estimated_amount: string
  approved_amount?: string
  spent_amount?: string
  surrendered_amount?: string
  supplier_no: string
}

interface LoggedInUser {
  id: number
  user_name: string
  department: string
  department_id: number
  role: string
  permissions: {
    can_create_imprest: boolean
    can_access_department_documents: boolean
    can_access_all_documents: boolean
    can_approve_documents: boolean
    can_create_payment_transfers: boolean
  }
  individual_role: string
  department_role: string
  role_details?: {
    role_name?: string
  }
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
  id: number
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
  DCLink: number
  Name: string
  Account: string
}

interface Account {
  Master_Sub_Account: string
  Description: string
}

interface Attachment {
  attachment_id: number
  file_name: string
  file_path: string
  file_size: number
  attachment_type: string
}

// ─── Status colors ────────────────────────────────────────────────────────────
const statusColor: Record<string, string> = {
  FinanceApproved: '#7C3AED',
  Draft:           '#6B7280',
  Surrendered:     '#FF9800',
  Approved:      '#1976D2',
  Completed:       '#4CAF50',
  Rejected:        '#EF5350',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const toSageDate = (date: Date = new Date()) => `/Date(${date.getTime()})/`

// debtor_code (e.g. 10) → Sage CustomerCode (e.g. "00010I")
const toSageCustomerCode = (code: string | number): string => {
  const num = String(code).replace(/\D/g, '')
  if (!num) return ''
  return num.padStart(5, '0') + 'I'
}

// ─── Sage API call ────────────────────────────────────────────────────────────
const callSage = async (endpoint: string, payload: any) => {
  const res = await axios.post(
    `${SAGE_API_BASE}/${endpoint}`,
    payload,
    {
      timeout: 8000,
      headers: {
        'Content-Type': 'application/json',
      },
      auth: {
        username: 'admin',
        password: 'admin',
      },
    }
  )

  return res.data
}
// ─── Component ────────────────────────────────────────────────────────────────
export default function EditSurrenderDetailsPage() {
  const router = useRouter()
  const { id } = useParams()

  const [selectedMenu, setSelectedMenu] = useState('Surrender')
  const [loading,      setLoading]      = useState(true)
  const [saving,       setSaving]       = useState(false)
  const [loggedInUser, setLoggedInUser] = useState<LoggedInUser | null>(null)

  const [alert, setAlert] = useState<{
    open: boolean; message: string; severity: 'success' | 'error' | 'info' | 'warning'
  }>({ open: false, message: '', severity: 'success' })

  const [users,       setUsers]       = useState<User[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [projects,    setProjects]    = useState<Project[]>([])
  const [clients,     setClients]     = useState<Client[]>([])
  const [accounts,    setAccounts]    = useState<Account[]>([])

  const [formData, setFormData] = useState({
    surrenderNumber: '',
    imprestNumber:   '',
    requestNo:       '',
    userRequester:   '' as number | '',
    status:          '',
    userEntered:     '' as number | '',
    project:         '' as number | '',
    department:      '' as string | '',
    purpose:         '',
    surrender_date:  '',
    remarks:         '',
  })

  const [surrenderLines,      setSurrenderLines]      = useState<SurrenderLine[]>([])
  const [existingAttachments, setExistingAttachments] = useState<Attachment[]>([])
  const [newFiles,            setNewFiles]            = useState<File[]>([])

  // ── Load user ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (stored) {
      const u = JSON.parse(stored)
      setLoggedInUser({
        id:            u.id,
        user_name:     u.user_name,
        department:    u.department,
        department_id: u.department_id,
        role:          u.individual_role || u.department_role || u.role_details?.role_name || 'user',
        permissions:   u.permissions,
        individual_role: u.individual_role || '',
        department_role: u.department_role || '',
        role_details: u.role_details || {},
      })
    }
  }, [])

  useEffect(() => {
    fetchUsers(); fetchDepartments(); fetchProjects(); fetchClients(); fetchAccounts()
  }, [])

  useEffect(() => { if (id) fetchSurrender() }, [id])

    useEffect(() => {
    console.log("Logged In User", loggedInUser)
}, [loggedInUser])

  const fetchUsers = async () => {
    try { const r = await axios.get(`${API_BASE_URL}/users/users/`); setUsers(r.data) }
    catch { showAlert('Failed to load users', 'warning') }
  }
  const fetchDepartments = async () => {
    try { const r = await axios.get(`${API_BASE_URL}/department/departments/`); setDepartments(r.data) }
    catch { console.error('Failed to load departments') }
  }
  const fetchProjects = async () => {
    try { const r = await axios.get(`${API_BASE_URL}/project/projects-list/`); setProjects(r.data) }
    catch { console.error('Failed to load projects') }
  }
  const fetchClients = async () => {
    try { const r = await axios.get(`${API_BASE_URL}/client/clients-list/`); console.log(r.data); setClients(r.data); }
    catch { console.error('Failed to load clients') }
  }
  const fetchAccounts = async () => {
    try { const r = await axios.get(`${API_BASE_URL}/account/accounts-list/`); setAccounts(r.data) }
    catch { console.error('Failed to load accounts') }
  }

  const fetchSurrender = async () => {
    try {
      const res  = await axios.get(`${API_BASE_URL}/imprest/${id}/`)
      const data = res.data;
      console.log(data);

      setFormData({
        surrenderNumber: data.imprest_id     || '',
        imprestNumber:   data.request_no     || '',
        requestNo:       data.request_no     || '',
        userRequester:   data.user_requested || '',
        status:          data.status         || '',
        userEntered:     data.user_entered   || '',
        project:         data.project        || '',
        department:      data.department|| String(data.department)     || '',
        purpose:         data.purpose        || '',
        surrender_date:  data.surrender_date || '',
        remarks:         data.remarks        || '',
      })

      setSurrenderLines(
        (data.surrender_lines || data.request_lines || []).map((line: any, idx: number) => ({
          breakdown_id:       line.breakdown_id,
          srNo:               String(idx + 1),
          debtor_code:        line.debtor_code        || '',
          debtor_name:        line.debtor_name        || '',
          description:        line.description        || '',
          gl_account:         line.gl_account         || '',
          account_name:       line.account_name       || '',
          estimated_amount:   line.estimated_amount?.toString()   || '',
          approved_amount:    line.approved_amount?.toString()    || '',
          spent_amount:       line.spent_amount?.toString()       || '',
          surrendered_amount: line.surrendered_amount?.toString() || '',
          supplier_no:        line.supplier_no        || '',
        }))
      )
      setExistingAttachments(data.attachments || [])
    } catch (err) {
      console.error('Error fetching surrender', err)
      showAlert('Failed to load surrender data', 'error')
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
    setSurrenderLines((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  // ── Update multiple fields on a row atomically (used by Autocomplete pairs) ──
  // Calling handleRowChange twice back-to-back (e.g. debtor_code then debtor_name)
  // reads the same stale `surrenderLines` from the closure because React batches
  // state updates, so the second call would silently discard the first one's
  // change. This does both updates in one state transition instead.
  const handleRowMultiChange = (index: number, changes: Partial<SurrenderLine>) => {
    setSurrenderLines((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], ...changes }
      return updated
    })
  }

  const addRow = () =>
    setSurrenderLines((p) => [
      ...p,
      {
        srNo: String(p.length + 1), debtor_code: '', debtor_name: '',
        description: '', gl_account: '', account_name: '',
        estimated_amount: '', approved_amount: '', spent_amount: '',
        surrendered_amount: '', supplier_no: '',
      },
    ])

  const handleDeleteLine     = (i: number) => setSurrenderLines(surrenderLines.filter((_, idx) => idx !== i))
  const handleFileDelete     = (i: number) => setNewFiles((p) => p.filter((_, idx) => idx !== i))
  const handleDeleteAllFiles = ()           => setNewFiles([])

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) setNewFiles((p) => [...p, ...Array.from(e.target.files!)])
  }

  const handleDeleteExistingAttachment = async (attachmentId: number) => {
    if (!window.confirm('Delete this attachment?')) return
    try {
      await axios.delete(`${API_BASE_URL}/imprest/attachments/${attachmentId}/`)
      setExistingAttachments((p) => p.filter((a) => a.attachment_id !== attachmentId))
      showAlert('Attachment deleted', 'success')
    } catch { showAlert('Failed to delete attachment', 'error') }
  }

  const uploadAttachments = async () => {
    try {
      const fd = new FormData()
      newFiles.forEach((f) => fd.append('files', f))
      fd.append('attachment_type', 'Support')
      await axios.post(`${API_BASE_URL}/imprest/${id}/upload-multiple-attachments/`, fd)
    } catch { showAlert('Failed to upload attachments', 'warning') }
  }

  // ── Validation ─────────────────────────────────────────────────────────────
  // Every surrender line must have a spent amount filled in before submitting.
  const getBlankSpentAmountLines = () =>
    surrenderLines.filter(
      (line) => line.spent_amount === undefined ||
        line.spent_amount === null ||
        String(line.spent_amount).trim() === ''
    )

  // ── Build payload ──────────────────────────────────────────────────────────
  const buildPayload = (overrideStatus?: string) => ({
    user_requested: formData.userRequester,
    user_entered:   loggedInUser?.id || formData.userEntered,
    created_by:     loggedInUser?.id,
    department:     formData.department||'finance',
    project:        formData.project,
    purpose:        formData.purpose,
    status:         overrideStatus || formData.status,
    surrender_date: formData.surrender_date,
    remarks:        formData.remarks,
    request_lines:  surrenderLines.map((line) => ({
      breakdown_id:       line.breakdown_id,
      debtor_code:        line.debtor_code,
      debtor_name:        line.debtor_name,
      description:        line.description,
      gl_account:         line.gl_account,
      expense_head:       line.gl_account,
      account_name:       line.account_name,
      estimated_amount:   parseFloat(line.estimated_amount   || '0'),
      approved_amount:    line.approved_amount    ? parseFloat(line.approved_amount)    : null,
      spent_amount:       line.spent_amount       ? parseFloat(line.spent_amount)       : null,
      surrendered_amount: line.surrendered_amount ? parseFloat(line.surrendered_amount) : null,
      supplier_no:        line.supplier_no,
    })),
  })

  // ── Action Handlers ────────────────────────────────────────────────────────
  const handleSaveDraft = async () => {
    try {
      
      setSaving(true)
      await axios.put(`${API_BASE_URL}/imprest/${id}/`, buildPayload('Draft'))
      if (newFiles.length > 0) await uploadAttachments()
      showAlert('Draft saved!', 'success')
      setTimeout(() => router.push('/surrender'), 1500)
    } catch (e: any) {
      showAlert(e.response?.data?.detail || 'Failed to save draft', 'error')
    } finally { setSaving(false) }
  }

  const handleSubmitSurrender = async () => {
    if (!surrenderLines.length) { showAlert('Add at least one surrender line', 'warning'); return }

    // ✅ Spent Amount is mandatory on every line before submitting
    const blankSpentLines = getBlankSpentAmountLines()
    if (blankSpentLines.length > 0) {
      const lineNos = blankSpentLines.map((l) => l.srNo).join(', ')
      showAlert(`Spent Amount cannot be blank (Line ${lineNos})`, 'warning')
      return
    }

    try {
      console.log(buildPayload('Surrendered'));
      setSaving(true)
      await axios.put(`${API_BASE_URL}/imprest/${id}/`, buildPayload('Surrendered'))
      if (newFiles.length > 0) await uploadAttachments()
      showAlert('Surrender submitted!', 'success')
      setTimeout(() => router.push('/surrender'), 1500)
    } catch (e: any) {
      showAlert(e.response?.data?.detail || 'Failed to submit', 'error')
    } finally { setSaving(false) }
  }

  const handleFMApprove = async () => {
    try {
      setSaving(true)
      await axios.put(`${API_BASE_URL}/imprest/${id}/`, buildPayload('Approved'))
      showAlert('Approved by  Manager!', 'success')
      setTimeout(() => router.push('/surrender'), 1500)
    } catch (e: any) {
      showAlert(e.response?.data?.detail || 'Approval failed', 'error')
    } finally { setSaving(false) }
  }

  const handleFMReject = async () => {
    if (!formData.remarks.trim()) { showAlert('Add rejection remarks first', 'warning'); return }
    try {
      setSaving(true)
      await axios.patch(`${API_BASE_URL}/imprest/${id}/`, { status: 'Rejected', remarks: formData.remarks })
      showAlert('Rejected. Sent back to user.', 'info')
      setTimeout(() => router.push('/surrender'), 1500)
    } catch (e: any) {
      showAlert(e.response?.data?.detail || 'Rejection failed', 'error')
    } finally { setSaving(false) }
  }

  const handleDirectorApprove = async () => {
    try {
      setSaving(true)

      // 1. Status → Completed
      await axios.patch(`${API_BASE_URL}/imprest/${id}/`, { status: 'Completed' })
      setFormData((p) => ({ ...p, status: 'Completed' }))

      // 2. Sage posting — har line ka alag CustomerCode
      try {
        const dateMs      = toSageDate()
        const sageErrors: string[] = []

        for (const line of surrenderLines) {
          if (!line.gl_account) continue

          const customerCode   = toSageCustomerCode(line.debtor_code || '')
          const amountUsed     = parseFloat(line.spent_amount      || line.approved_amount || '0')
          const amountReturned = parseFloat(line.surrendered_amount || '0')

          if (!customerCode || customerCode === 'I') {
            sageErrors.push(`Line ${line.srNo}: No debtor code`)
            continue
          }

          try {
            // Debit — amount used
            await callSage('CustomerTransactionPost', {
              CustomerTransactionPost: {
                Date:            dateMs,
                CustomerCode:    customerCode,
                Reference:       `${formData.requestNo}-${line.srNo}-SUR`,
                TransactionCode: 'IN',
                Amount:          String(Math.round(amountUsed)),
              },
            })

            // Credit — amount returned
            if (amountReturned > 0) {
              await callSage('CustomerTransactionPost', {
                CustomerTransactionPost: {
                  Date:            dateMs,
                  CustomerCode:    customerCode,
                  Reference:       `${formData.requestNo}-${line.srNo}-RET`,
                  TransactionCode: 'CR',
                  Amount:          String(Math.round(amountReturned)),
                },
              })
            }
          } catch (lineErr: any) {
            sageErrors.push(`Line ${line.srNo}: ${lineErr?.message || 'Sage error'}`)
          }
        }

        // GL Journal — ek batch mein sab lines
        const glLines   = surrenderLines
          .filter((l) => l.gl_account)
          .map((l) => ({
            accountCode: l.gl_account,
            debit:       parseFloat(l.spent_amount || l.approved_amount || '0'),
          }))
        const totalUsed = glLines.reduce((s, l) => s + l.debit, 0)

        await callSage('GLTransactionPost', {
          GLTransactionBatch: {
            Transactions: [
              ...glLines.map((l) => ({
                Date:            dateMs,
                AccountCode:     l.accountCode,
                Reference:       formData.requestNo,
                TransactionCode: 'JNL',
                Debit:           String(Math.round(l.debit)),
              })),
              {
                Date:            dateMs,
                AccountCode:     '99100',
                Reference:       formData.requestNo,
                TransactionCode: 'JNL',
                Credit:          String(Math.round(totalUsed)),
              },
            ],
          },
        })

        if (sageErrors.length > 0) {
          showAlert(`Completed! ${sageErrors.length} Sage line(s) failed — check manually.`, 'warning')
        } else {
          showAlert('Completed and posted to Sage!', 'success')
        }

      } catch {
        showAlert('Completed! Sage posting failed — check Sage manually.', 'warning')
      }

      setTimeout(() => router.push('/surrender'), 2000)

    } catch (e: any) {
      showAlert(e.response?.data?.detail || 'Director approval failed', 'error')
    } finally { setSaving(false) }
  }

  const handleDirectorReject = async () => {
    if (!formData.remarks.trim()) { showAlert('Add rejection remarks first', 'warning'); return }
    try {
      setSaving(true)
      await axios.patch(`${API_BASE_URL}/imprest/${id}/`, { status: 'Rejected', remarks: formData.remarks })
      showAlert('Rejected.', 'info')
      setTimeout(() => router.push('/surrender'), 1500)
    } catch (e: any) {
      showAlert(e.response?.data?.detail || 'Rejection failed', 'error')
    } finally { setSaving(false) }
  }

  // ── Role/permission helpers ────────────────────────────────────────────────
  const normalizeRole = (value?: string) => (value || '').trim().toLowerCase()

  const roleName = normalizeRole(loggedInUser?.role_details?.role_name || loggedInUser?.role || loggedInUser?.individual_role || loggedInUser?.department_role)
  const individualRole = normalizeRole(loggedInUser?.individual_role)
  const departmentRole = normalizeRole(loggedInUser?.department_role)
  const departmentName = normalizeRole(loggedInUser?.department)

  const isAdmin = ['admin'].includes(roleName)
  const isFinanceManager = departmentName === 'finance' && (departmentRole === 'manager' || individualRole === 'manager' || roleName === 'finance manager' || roleName === 'finance_manager')
  const isDepartmentAdmin = ['admin'].includes(departmentName)
  const isDepartmentFinance = ['finance', 'admin', 'management'].includes(departmentName)
  const isDepartmentManager = departmentRole === 'manager'
  const isDepartmentManagerOtherThanFinance = isDepartmentManager && !['finance', 'admin', 'management'].includes(departmentName) && !['finance', 'admin', 'management'].includes(roleName)
  const isDirector = ['director', 'managing director', 'managing_director'].includes(roleName) || isAdmin
  const isadminDeptFinance = isAdmin && ['finance'].includes(departmentName)
  const isManagerDeptManagement = isDepartmentManager && ['management'].includes(departmentName)
  const isAdminDeptAdmin = isAdmin && ['admin'].includes(departmentName)
  const isMgtDept = ['management'].includes(departmentName)

  // const currentRecordDepartment = formData.department || ''
  const currentRecordDepartmentName = normalizeRole(formData?.department)
  const isCurrentUserOwner = Number(formData.userRequester) === Number(loggedInUser?.id)
  const canEditCurrentRecord = (() => {
    if (!loggedInUser) return false
    if (isAdmin || isFinanceManager || isDepartmentAdmin || isDepartmentFinance) return true
    if (isDepartmentManager || isDepartmentManagerOtherThanFinance) {
      console.log('currentRecordDepartmentName', currentRecordDepartmentName);
      console.log('departmentName', departmentName);
      console.log(currentRecordDepartmentName === departmentName);
      return currentRecordDepartmentName === departmentName
    }
    if (isCurrentUserOwner) {
      return true
    }
    return false
  })()

  const canApproveCurrentRecord = (isDepartmentAdmin && isAdmin) || (isDepartmentManager && isMgtDept)
  // || isFinanceManager || (isDepartmentFinance && isDepartmentManager)
  const canSubmitCurrentRecord = canEditCurrentRecord && ['Draft', 'FinanceApproved', 'Rejected'].includes(formData.status)

  const isCompleted = formData.status === 'Completed'
  const isFMEditing = isFinanceManager && formData.status === 'Surrendered'
  const isReadOnly = isCompleted && !isAdmin
  const canEditSpentAmount = isFMEditing || (canEditCurrentRecord && ['Draft', 'FinanceApproved', 'Rejected'].includes(formData.status))
  const canEditOtherFields = canEditCurrentRecord && !isCompleted

  // ── Display helpers ────────────────────────────────────────────────────────
  const getUserDisplayName = (u: User) =>
    u.user_name || u.name ||
    (u.first_name && u.last_name ? `${u.first_name} ${u.last_name}` : '') ||
    u.username || `User ${u.id}`

  const getProjectId   = (p: Project) => p.ProjectLink ?? p.id ?? 0
  const getProjectName = (p: Project) => p.ProjectName ?? p.project_name ?? p.name ?? `Project ${p.id}`

  if (loading) return (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
      <CircularProgress />
    </Box>
  )

  return (
    <Box sx={{ display: 'flex', height: '100vh', bgcolor: '#F5F7FA', overflow: 'hidden' }}>
      <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />

      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <Header />

        <Box sx={{ flexGrow: 1, overflow: 'auto', p: 3 }}>
          <Breadcrumbs separator={<NavigateNextIcon fontSize="small" />} sx={{ mb: 2 }}>
            <Link underline="hover" sx={{ cursor: 'pointer', fontSize: '0.875rem' }}
              onClick={() => router.push('/surrender')}>
              Surrender
            </Link>
            <Typography fontSize="0.875rem">Edit Surrender</Typography>
          </Breadcrumbs>

          <Paper sx={{ p: 4, borderRadius: 2 }}>

            {/* ── Header ── */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
              <Typography variant="h5" sx={{ fontWeight: 600 }}>Edit Surrender</Typography>
              {formData.status && (
                <Box sx={{
                  px: 2, py: 0.5, borderRadius: 2, color: 'white',
                  bgcolor: statusColor[formData.status] || '#6B7280',
                  fontSize: '0.8rem', fontWeight: 600,
                }}>
                  {formData.status === 'FinanceApproved' ? 'Finance Approved' : formData.status}
                </Box>
              )}
            </Box>

            {/* ── Alerts ── */}
            {isCompleted && (
              <Alert severity="info" sx={{ mb: 3 }}>
                This surrender is <strong>Completed</strong>. GL journal posted to Sage.
              </Alert>
            )}
            {formData.status === 'Rejected' && (
              <Alert severity="warning" sx={{ mb: 3 }}>
                <strong>Rejected.</strong> Review remarks, make changes and re-submit.
                {formData.remarks && <><br /><strong>Reason:</strong> {formData.remarks}</>}
              </Alert>
            )}
            {isFMEditing && (
              <Alert severity="info" sx={{ mb: 3 }}>
                <strong> Review:</strong> You may adjust <em>Spent Amount</em> before approving.
              </Alert>
            )}

            {/* ── Form Fields ── */}
            <Grid container spacing={3} mb={4}>
              <Grid item xs={12} md={4}>
                <TextField label="Surrender Number" size="small" fullWidth disabled
                  value={formData.surrenderNumber} sx={{ bgcolor: '#F9FAFB' }} />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField label="Imprest Number" size="small" fullWidth disabled
                  value={formData.imprestNumber} sx={{ bgcolor: '#F9FAFB' }} />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField label="Surrender Date" size="small" type="date" fullWidth
                  disabled={ !canEditOtherFields}
                  value={formData.surrender_date}
                  onChange={(e) => handleFormChange('surrender_date', e.target.value)}
                  InputLabelProps={{ shrink: true }} sx={{ bgcolor: '#F9FAFB' }} />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField select label="User Requester *" size="small" fullWidth
                  disabled
                  value={formData.userRequester}
                  onChange={(e) => handleFormChange('userRequester', Number(e.target.value))}
                  sx={{ bgcolor: '#F9FAFB' }}>
                  {users.map((u) => (
                    <MenuItem key={u.id} value={u.id}>{getUserDisplayName(u)}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField select label="User Entered" size="small" fullWidth
                  disabled
                  value={formData.userEntered}
                  onChange={(e) => handleFormChange('userEntered', Number(e.target.value))}
                  sx={{ bgcolor: '#F9FAFB' }}>
                  {users.map((u) => (
                    <MenuItem key={u.id} value={u.id}>{getUserDisplayName(u)}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField select label="Project *" size="small" fullWidth
                  disabled
                  value={formData.project}
                  onChange={(e) => handleFormChange('project', Number(e.target.value))}
                  sx={{ bgcolor: '#F9FAFB' }}>
                  {projects.map((p) => (
                    <MenuItem key={getProjectId(p)} value={getProjectId(p)}>{getProjectName(p)}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField  label="Department *" size="small" fullWidth
                  disabled
                  value={formData.department}
                  onChange={(e) => handleFormChange('department', e.target.value)}
                  sx={{ bgcolor: '#F9FAFB' }} />
              </Grid>
              <Grid item xs={12} md={8}>
                <TextField label="Purpose *" multiline rows={3} fullWidth
                  disabled
                  value={formData.purpose}
                  onChange={(e) => handleFormChange('purpose', e.target.value)}
                  sx={{ bgcolor: '#F9FAFB' }} />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  label={isFMEditing ? 'Remarks / Rejection Reason *' : 'Remarks'}
                  multiline rows={2} fullWidth
                  disabled={isCompleted && !isAdmin}
                  value={formData.remarks}
                  onChange={(e) => handleFormChange('remarks', e.target.value)}
                  sx={{ bgcolor: '#F9FAFB' }}
                  helperText={(isFMEditing || isDirector) && !isCompleted ? 'Required if rejecting' : ''}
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
                    <Box key={file.attachment_id} sx={{
                      position: 'relative', width: 120, height: 120,
                      border: '1px solid #E5E7EB', borderRadius: 2, p: 2,
                      display: 'flex', flexDirection: 'column',
                      alignItems: 'center', justifyContent: 'center', bgcolor: 'white',
                    }}>
                      <UploadIcon sx={{ fontSize: 40, color: '#FF6B35', mb: 1 }} />
                      <Typography variant="caption" sx={{
                        textAlign: 'center', wordBreak: 'break-all',
                        fontSize: '0.7rem', color: '#6B7280',
                      }}>
                        {file.file_name.length > 15
                          ? file.file_name.substring(0, 12) + '...'
                          : file.file_name}
                      </Typography>
                      <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#9CA3AF', mt: 0.5 }}>
                        {(file.file_size / 1024).toFixed(2)} KB
                      </Typography>
                      {!isReadOnly && (
                        <IconButton size="small"
                          onClick={() => handleDeleteExistingAttachment(file.attachment_id)}
                          sx={{
                            position: 'absolute', top: 4, right: 4,
                            bgcolor: 'white', boxShadow: 1, width: 20, height: 20,
                          }}>
                          <CloseIcon sx={{ fontSize: 14, color: '#6B7280' }} />
                        </IconButton>
                      )}
                    </Box>
                  ))}
                </Box>
              </Box>
            )}

            {/* ── Upload New ── */}
            {!isReadOnly && (canEditOtherFields || isFMEditing) && (
              <Box sx={{ mb: 4 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
                  Upload New Documents
                </Typography>
                {newFiles.length === 0 ? (
                  <Box sx={{
                    border: '2px dashed #E5E7EB', borderRadius: 2,
                    p: 4, textAlign: 'center', bgcolor: '#FAFAFA',
                  }}>
                    <input accept="*/*" style={{ display: 'none' }}
                      id="file-upload" type="file" multiple onChange={handleFileUpload} />
                    <label htmlFor="file-upload">
                      <Button component="span" sx={{ textTransform: 'none', color: '#6B7280' }}>
                        <UploadIcon sx={{ mr: 1 }} /> Click to upload
                      </Button>
                    </label>
                  </Box>
                ) : (
                  <Box>
                    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                      {newFiles.map((file, i) => (
                        <Box key={i} sx={{
                          position: 'relative', width: 120, height: 120,
                          border: '1px solid #E5E7EB', borderRadius: 2, p: 2,
                          display: 'flex', flexDirection: 'column',
                          alignItems: 'center', justifyContent: 'center', bgcolor: 'white',
                        }}>
                          <UploadIcon sx={{ fontSize: 40, color: '#FF6B35', mb: 1 }} />
                          <Typography variant="caption" sx={{
                            textAlign: 'center', fontSize: '0.7rem', color: '#6B7280',
                          }}>
                            {file.name.length > 15
                              ? file.name.substring(0, 12) + '...'
                              : file.name}
                          </Typography>
                          <IconButton size="small" onClick={() => handleFileDelete(i)}
                            sx={{
                              position: 'absolute', top: 4, right: 4,
                              bgcolor: 'white', boxShadow: 1, width: 20, height: 20,
                            }}>
                            <CloseIcon sx={{ fontSize: 14, color: '#6B7280' }} />
                          </IconButton>
                        </Box>
                      ))}
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" sx={{ color: '#6B7280' }}>
                        {newFiles.length} file(s) ready
                      </Typography>
                      <Button size="small" onClick={handleDeleteAllFiles}
                        sx={{ textTransform: 'none', color: '#6B7280', border: '1px solid #E5E7EB', px: 2 }}>
                        Delete All
                      </Button>
                    </Box>
                  </Box>
                )}
              </Box>
            )}

            {/* ── Surrender Lines ── */}
            <Typography fontWeight={600} mb={2}>Surrender Lines</Typography>
            <TableContainer sx={{ border: '1px solid #E5E7EB', borderRadius: 2, overflowX: 'auto' }}>
              <Table
                  sx={{
                    minWidth: 1900,
                    tableLayout: 'fixed'
                  }}
                >
                <TableHead sx={{ bgcolor: '#F9FAFB' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 400, width: 60 }}>
                      Sr No
                    </TableCell>

                    <TableCell sx={{ fontWeight: 400, width: 200 }}>
                      Debtor Code
                    </TableCell>

                    <TableCell sx={{ fontWeight: 400, width: 200 }}>
                      Debtor Name
                    </TableCell>

                    <TableCell sx={{ fontWeight: 400, width: 150 }}>
                      Description
                    </TableCell>

                    <TableCell sx={{ fontWeight: 400, width: 180 }}>
                      GL Account
                    </TableCell>

                    <TableCell sx={{ fontWeight: 400, width: 200 }}>
                      Account Name
                    </TableCell>

                    <TableCell sx={{ fontWeight: 400, width: 160 }}>
                      Est. Amt
                    </TableCell>

                    <TableCell sx={{ fontWeight: 400, width: 160 }}>
                      Appr. Amt
                    </TableCell>

                    <TableCell sx={{ fontWeight: 400, width: 160 }}>
                      Spent Amt <span style={{ color: '#EF5350' }}>*</span>
                    </TableCell>

                    <TableCell sx={{ fontWeight: 400, width: 160 }}>
                      Surrendered Amt
                    </TableCell>

                    <TableCell sx={{ fontWeight: 400, width: 180 }}>
                      Supplier
                    </TableCell>

                    {!isReadOnly && (
                      <TableCell sx={{ fontWeight: 600, width: 80 }}>
                        Action
                      </TableCell>
                    )}
                  </TableRow>
                </TableHead>

                <TableBody>
                  {surrenderLines.map((row, i) => {
                    const spentAmountBlank = !row.spent_amount || String(row.spent_amount).trim() === ''
                    return (
                    <TableRow key={i}>
                      <TableCell>{row.srNo}</TableCell>

                      {/* Debtor Code */}
                      <TableCell>
                        <Autocomplete
                          size="small"
                          fullWidth
                          disabled={isReadOnly || canEditOtherFields}
                          options={clients}
                          getOptionLabel={(o) => o.Account}
                          isOptionEqualToValue={(option, value) =>
                            option.DCLink === value.DCLink
                          }
                          value={clients.find((c) => c.Account === row.debtor_code) || null}
                          onChange={(_, val) => {
                            handleRowMultiChange(i, {
                              debtor_code: val?.Account || '',
                              debtor_name: val?.Name || '',
                            })
                          }}
                          renderInput={(params) => <TextField {...params} size="small" />}
                          renderOption={(props, option) => (
                            <li {...props} key={option.DCLink}>
                              {option.Account}
                            </li>
                          )}
                        />
                      </TableCell>

                      {/* Debtor Name */}
                      <TableCell>
                        <Autocomplete
                        size="small"
                        fullWidth
                        disabled={isReadOnly || canEditOtherFields}
                        options={clients}
                        getOptionLabel={(o) => o.Name}
                        isOptionEqualToValue={(option, value) =>
                          option.DCLink === value.DCLink
                        }
                        value={clients.find((c) => c.Account === row.debtor_code) || null}
                        onChange={(_, val) => {
                          handleRowMultiChange(i, {
                            debtor_code: val?.Account || '',
                            debtor_name: val?.Name || '',
                          })
                        }}
                        renderOption={(props, option) => (
                          <li {...props} key={option.DCLink}>
                            {option.Name} ({option.Account})
                          </li>
                        )}
                        renderInput={(params) => (
                          <TextField {...params} size="small" />
                        )}
                      />
                      </TableCell>

                      

                      {/* Description */}
                      <TableCell>
                        <TextField size="small" fullWidth
                          disabled={isReadOnly || canEditOtherFields}
                          value={row.description}
                          onChange={(e) => handleRowChange(i, 'description', e.target.value)} />
                      </TableCell>

                      {/* GL Account */}
                      <TableCell>
                        <Autocomplete size="small" fullWidth
                          disabled={isReadOnly || canEditOtherFields}
                          options={accounts}
                          getOptionLabel={(o) => o.Master_Sub_Account}
                          value={accounts.find((a) => a.Master_Sub_Account === row.gl_account) || null}
                          onChange={(_, val) => {
                            handleRowMultiChange(i, {
                              gl_account: val?.Master_Sub_Account || '',
                              account_name: val?.Description || '',
                            })
                          }}
                          renderInput={(params) => <TextField {...params} size="small" />}
                        />
                      </TableCell>

                      {/* Account Name */}
                      <TableCell>
                        <Autocomplete size="small" fullWidth
                          disabled={isReadOnly || canEditOtherFields}
                          options={accounts}
                          getOptionLabel={(o) => o.Description}
                          value={accounts.find((a) => a.Master_Sub_Account === row.gl_account) || null}
                          onChange={(_, val) => {
                            handleRowMultiChange(i, {
                              gl_account: val?.Master_Sub_Account || '',
                              account_name: val?.Description || '',
                            })
                          }}
                          renderInput={(params) => <TextField {...params} size="small" />}
                        />
                      </TableCell>

                      {/* Estimated Amount — read only */}
                      <TableCell>
                        <TextField size="small" type="number" fullWidth disabled
                          value={row.estimated_amount || ''} sx={{ bgcolor: '#F9FAFB' }} />
                      </TableCell>

                      {/* Approved Amount — read only */}
                      <TableCell>
                        <TextField size="small" type="number" fullWidth 
                          value={row.approved_amount || ''}  
                          onChange={(e) => handleRowChange(i, 'approved_amount', e.target.value)}
                          sx={isFMEditing ? { bgcolor: '#FFF8E1' } : {}} />
                      </TableCell>

                      {/* Spent Amount — FM editable, required */}
                      <TableCell>
                        <TextField size="small" type="number" fullWidth
                          required
                          error={spentAmountBlank}
                          helperText={spentAmountBlank ? 'Required' : ''}
                          value={row.spent_amount || ''}
                          onChange={(e) => handleRowChange(i, 'spent_amount', e.target.value)}
                          sx={isFMEditing ? { bgcolor: '#FFF8E1' } : {}} />
                      </TableCell>

                      {/* Surrendered Amount */}
                      <TableCell>
                        <TextField size="small" type="number" fullWidth
                          value={row.surrendered_amount || ''}
                          onChange={(e) => handleRowChange(i, 'surrendered_amount', e.target.value)} />
                      </TableCell>

                      {/* Supplier */}
                      <TableCell>
                        <TextField size="small" fullWidth
                          disabled={isReadOnly || !canEditOtherFields}
                          value={row.supplier_no}
                          onChange={(e) => handleRowChange(i, 'supplier_no', e.target.value)} />
                      </TableCell>

                      {/* Action */}
                      {!isReadOnly && (
                        <TableCell align="center">
                          {canEditOtherFields && (
                            <IconButton size="small" onClick={() => handleDeleteLine(i)} color="error">
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  )})}
                </TableBody>
              </Table>
            </TableContainer>

            {/* {canEditOtherFields && (
              <Button onClick={addRow} sx={{ mt: 2, textTransform: 'none' }}>+ Add More</Button>
            )} */}

            {/* ── Action Buttons ── */}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 4, flexWrap: 'wrap' }}>

              {/* User/Admin: Draft, FinanceApproved, Rejected */}
              {!isCompleted && canSubmitCurrentRecord && (
                <>
                  {formData.status !== 'FinanceApproved' && (
                    <Button variant="outlined" onClick={handleSaveDraft} //disabled={saving}
                      sx={{ textTransform: 'none' }}>
                      {saving ? 'Saving...' : 'Save Draft'}
                    </Button>
                  )}
                  <Button variant="contained" onClick={handleSubmitSurrender} disabled={saving}
                    sx={{ bgcolor: '#FF9800', textTransform: 'none' }}>
                    {saving ? 'Submitting...' : 'Submit Surrender'}
                  </Button>
                </>
              )}

              {/* FM/Admin: Surrendered */}
              {!isCompleted && canApproveCurrentRecord && formData.status === 'Surrendered' && (
                <>
                  <Button variant="contained" color="error" onClick={handleFMReject}
                    disabled={saving} sx={{ textTransform: 'none' }}>
                    {saving ? 'Rejecting...' : 'Reject'}
                  </Button>
                  <Button variant="contained" onClick={handleFMApprove} disabled={saving}
                    sx={{ bgcolor: '#1976D2', textTransform: 'none' }}>
                    {saving ? 'Approving...' : 'Approve'}
                  </Button>
                </>
              )}

              {/* Director/Admin: Approved */}
              {!isCompleted && (isadminDeptFinance || isAdminDeptAdmin || isManagerDeptManagement) && formData.status === 'Approved' && (
                <>
                  <Button variant="contained" color="error" onClick={handleDirectorReject}
                    disabled={saving} sx={{ textTransform: 'none' }}>
                    {saving ? 'Rejecting...' : 'Director Reject'}
                  </Button>
                  <Button variant="contained" onClick={handleDirectorApprove} disabled={saving}
                    sx={{ bgcolor: '#4CAF50', textTransform: 'none' }}>
                    {saving ? 'Processing...' : 'Approve & Complete'}
                  </Button>
                </>
              )}

              <Button variant="outlined" onClick={() => router.back()} sx={{ textTransform: 'none' }}>
                Cancel
              </Button>
            </Box>

          </Paper>
        </Box>
      </Box>

      <Snackbar open={alert.open} autoHideDuration={6000} onClose={handleCloseAlert}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Alert onClose={handleCloseAlert} severity={alert.severity} sx={{ width: '100%' }}>
          {alert.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}