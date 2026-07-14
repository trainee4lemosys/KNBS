'use client'

import React, { useState, useEffect } from 'react'
import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  TextField,
  MenuItem,
  Chip,
  IconButton,
  Menu,
  MenuItem as MenuItemComponent,
} from '@mui/material'
import {
  MoreVert as MoreVertIcon,
  Visibility as ViewIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material'
import Sidebar from '../main/Sidebar'
import Header from '../main/Header'
import { useRouter } from 'next/navigation'
import axios from 'axios'

// ─── Types ────────────────────────────────────────────────────────────────────
interface ImprestRow {
  imprest_id: number
  request_no: string
  user_requested: number
  user_requested_name: string
  department: number
  department_name: string
  project_name: string
  status: string
  status_display: string
  created_on: string
}

interface LoggedInUser {
  id: number
  user_name: string
  department: string
  department_id: number
  role_name: string
  permissions: {
    can_create_imprest: boolean
    can_access_department_documents: boolean
    can_access_all_documents: boolean
    can_approve_documents: boolean
    can_create_payment_transfers: boolean
  }
  individual_role: string
  department_role: string
}

// ─── Docs-aligned statuses ────────────────────────────────────────────────────
const PENDING_STATUSES   = ['Submitted', 'HODApproved']
const COMPLETED_STATUSES = ['FinanceApproved', 'Completed']

// ─── Role helpers ─────────────────────────────────────────────────────────────
const isHODRole      = (r: string) => ['Manager'].includes(r)
const isFinanceRole  = (r: string) => ['Finance Manager', 'Admin'].includes(r)
const isFinanceManager = (r: string, d: string) => r === 'Manager' && d === 'Finance'
const isAdminRoleAdminDept    = (r: string, d: string) => r === 'Admin' && d === 'Admin'
const isAdminRoleFinanceDept  = (r: string, d: string) => r === 'Admin' && d === 'Finance'
const isAdminRoleAuditDept    = (r: string, d: string) => r === 'Admin' && d === 'Audit'
const isViewerRole   = (r: string) => r === 'Viewer'


// ─── Request type tabs — role ke hisab se ────────────────────────────────────
// Docs:
//   User          → sirf apne requests
//   Manager       → dept documents
//   Director      → sab documents
//   Finance Mgr   → dept + apne
//   Admin         → sab
//   Viewer        → sirf apne (view only)
const ALL_REQUEST_TYPES = [
  { label: 'My Requests',    color: '#FF6B35', key: 'my',           roles: ['User','Finance','Finance Manager','Manager','Director','Admin','Viewer'] },
  { label: 'Dept Requests',  color: '#FF6B35', key: 'dept',         roles: ['Manager','Director','Admin','Finance Manager'] },
  { label: 'Pending My',     color: '#FF9800', key: 'pending-my',   roles: ['User','Finance','Finance Manager','Manager','Director','Admin'] },
  { label: 'Pending Dept',   color: '#FF9800', key: 'pending-dept', roles: ['Manager','Director','Admin','Finance Manager'] },
  { label: 'Completed My',   color: '#4CAF50', key: 'completed-my', roles: ['User','Finance','Finance Manager','Manager','Director','Admin','Viewer'] },
  { label: 'Completed Dept', color: '#4CAF50', key: 'completed-dept', roles: ['Manager','Director','Admin','Finance Manager'] },
]

const years  = ['2024', '2025', '2026']
const months = ['January','February','March','April','May','June',
                'July','August','September','October','November','December']

// ─── Status chip styling ──────────────────────────────────────────────────────
const statusChipStyle = (status: string) => {
  switch (status) {
    case 'Draft':           return { bgcolor: '#F3F4F6', color: '#6B7280' }
    case 'Submitted':       return { bgcolor: '#EFF6FF', color: '#2563EB' }
    case 'HODApproved':     return { bgcolor: '#FFF3E0', color: '#FF9800' }
    case 'HODRejected':     return { bgcolor: '#FFEBEE', color: '#EF5350' }
    case 'FinanceApproved': return { bgcolor: '#E8F5E9', color: '#4CAF50' }
    case 'FinanceRejected': return { bgcolor: '#FFEBEE', color: '#EF5350' }
    case 'Completed':       return { bgcolor: '#E3F2FD', color: '#1976D2' }
    case 'Cancelled':       return { bgcolor: '#F3F4F6', color: '#9E9E9E' }
    default:                return { bgcolor: '#F3E5F5', color: '#8E24AA' }
  }
}

// ─── Role + Status based action permissions ───────────────────────────────────
// Docs workflow:
//   Draft        → owner/Admin edit kar sakta hai, owner/Admin delete kar sakta hai
//   Submitted    → HOD (Manager/Director/Admin) edit page se approve/reject karta hai
//   HODApproved  → Finance Manager/Admin edit page se approve/reject karta hai
//   Baaki sab    → sirf View

const canEdit = (row: ImprestRow, user: LoggedInUser): boolean => {
  if (isViewerRole(user.role_name)) return false
  if (row.status === 'Draft')       return row.user_requested === user.id || isAdminRoleAdminDept(user.role_name, user.department)
  if (row.status === 'Submitted')   return isHODRole(user.role_name) || isAdminRoleAdminDept(user.role_name,user.department)
  if (row.status === 'HODApproved') return isFinanceRole(user.role_name) || isAdminRoleAdminDept(user.role_name, user.department)|| isFinanceManager(user.role_name, user.department)
  return false
}

const canDelete = (row: ImprestRow, user: LoggedInUser): boolean => {
  if (isViewerRole(user.role_name)) return false
  const deletable = ['Draft', 'HODRejected', 'FinanceRejected', 'Cancelled' , 'Rejected']
  return deletable.includes(row.status) &&
    (row.user_requested === user.id || isAdminRoleAdminDept(user.role_name, user.department))
}

const getEditLabel = (status: string): string => {
  if (status === 'Submitted')   return 'HOD Review'
  if (status === 'HODApproved') return 'Finance Review'
  return 'Edit'
}

const ApiUrl = process.env.NEXT_PUBLIC_API_URL
// ─── Component ────────────────────────────────────────────────────────────────
export default function ImprestRequestPage() {
  const router = useRouter()

  const [imprestData,  setImprestData]  = useState<ImprestRow[]>([])
  const [filteredData, setFilteredData] = useState<ImprestRow[]>([])
  const [loggedInUser, setLoggedInUser] = useState<LoggedInUser | null>(null)

  const [selectedMenu, setSelectedMenu] = useState('Imprest')
  const [selectedType, setSelectedType] = useState(0)

  const [year,       setYear]       = useState('2026')
  const [month,      setMonth]      = useState('')
  const [department, setDepartment] = useState('')

  const [anchorEl,    setAnchorEl]    = useState<null | HTMLElement>(null)
  const [selectedRow, setSelectedRow] = useState<ImprestRow | null>(null)

  // ── Load user from localStorage ───────────────────────────────────────────
  // localStorage structure from your API:
  // { id, user_name, department: "IT", department_id,
  //   department_role: "Admin",
  //   role_details: { role_name: "Admin" },
  //   permissions: { can_create_imprest, ... } }
  // useEffect(() => {
  //   const stored = localStorage.getItem('user')
  //   if (stored) {
  //     const u = JSON.parse(stored)
  //     console.log(u,"uuuuu");
  //     setLoggedInUser({
  //       id:            u.id,
  //       user_name:     u.user_name,
  //       department:    u.department,
  //       department_id: u.department_id,
  //       // role_details.role_name ya department_role — dono try karo
  //       role_name: u.role_details?.role_name || u.department_role || u.individual_role || '',
  //       permissions:   u.permissions,
  //     })
  //   }
  // }, [])

  useEffect(() => {
    const stored = localStorage.getItem('user')
    if (stored) {
      const u = JSON.parse(stored)
      const resolvedRole = u.role_details?.role_name || u.individual_role || u.department_role || ''
      
      console.log('✅ resolved role_name:', resolvedRole) // debug ke liye
      
      setLoggedInUser({
        id:            u.id,
        user_name:     u.user_name,
        department:    u.department,
        department_id: u.department_id,
        role_name:     resolvedRole,  // ✅ individual_role fallback
        permissions:   u.permissions,
        individual_role: u.individual_role,
        department_role: u.department_role
      })
    }
  }, [])

  // ── Fetch imprest data ────────────────────────────────────────────────────
  useEffect(() => { fetchImprestData() }, [])

  const fetchImprestData = async () => {
    try {
      const res = await axios.get(`${ApiUrl}/imprest/`)
      setImprestData(res.data)
    } catch (error) {
      console.error(error)
    }
  }

  const isAdminMgmtDept = (user: LoggedInUser) =>
    ['admin', 'management'].includes(user.department.trim().toLowerCase()) &&
    ['admin', 'manager'].includes(user.role_name.trim().toLowerCase())

  // ── Visible tabs based on role ────────────────────────────────────────────
  const visibleTypes = loggedInUser
    ? ALL_REQUEST_TYPES.filter((t) => {
        const adminMgmt = isAdminMgmtDept(loggedInUser)
        return adminMgmt ? true : t.roles.includes(loggedInUser.role_name)
      })
    : []

  // ── Re-apply filters ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!loggedInUser) return
    runFilters(selectedType, year, month, department, imprestData, loggedInUser)
  }, [imprestData, loggedInUser])

  // const runFilters = (
  //   typeIndex: number,
  //   yr: string,
  //   mn: string,
  //   dept: string,
  //   data: ImprestRow[],
  //   user: LoggedInUser
  // ) => {
  //   const typeKey = visibleTypes[typeIndex]?.key || 'my'
  //   let result = (() => {
  //     switch (typeKey) {
  //       case 'my':           return data.filter((r) => r.user_requested === user.id)
  //       case 'dept':         return data.filter((r) => r.department_name === user.department)
  //       case 'pending-my':   return data.filter((r) => r.user_requested === user.id && PENDING_STATUSES.includes(r.status))
  //       case 'pending-dept': return data.filter((r) => r.department_name === user.department && PENDING_STATUSES.includes(r.status))
  //       case 'completed-my': return data.filter((r) => r.user_requested === user.id && COMPLETED_STATUSES.includes(r.status))
  //       case 'completed-dept': return data.filter((r) => r.department_name === user.department && COMPLETED_STATUSES.includes(r.status))
  //       default: return data
  //     }
  //   })()

  //   if (yr) result = result.filter((r) => new Date(r.created_on).getFullYear().toString() === yr)
  //   if (mn) result = result.filter((r) => new Date(r.created_on).getMonth() === months.indexOf(mn))
  //   if (dept) result = result.filter((r) => r.department_name.toLowerCase() === dept.toLowerCase())

  //   setFilteredData(result)
  // }
  const runFilters = (
    typeIndex: number,
    yr: string,
    mn: string,
    dept: string,
    data: ImprestRow[],
    user: LoggedInUser
  ) => {
    const typeKey = visibleTypes[typeIndex]?.key || 'my'
    const adminMgmt = isAdminMgmtDept(user)

    let result = (() => {
      switch (typeKey) {
        case 'my':
          return data.filter((r) => r.user_requested === user.id)
        
        case 'dept':
          // ✅ Admin/Management dept with dept role sees all data
          if (adminMgmt) return data

          return isAdminRoleAdminDept(user.role_name, user.department) || isFinanceManager(user.role_name, user.department) || isAdminRoleFinanceDept(user.role_name, user.department ) || isAdminRoleAuditDept(user.role_name, user.department)
            ? data
            : data.filter((r) => r.department_name === user.department)
        
        case 'pending-my':
          return data.filter((r) =>
            r.user_requested === user.id && PENDING_STATUSES.includes(r.status)
          )
        
        case 'pending-dept':
          // ✅ Admin/Management dept with dept role sees all pending data
          if (adminMgmt) return data.filter((r) => PENDING_STATUSES.includes(r.status))

          return isAdminRoleAdminDept(user.role_name, user.department) || isAdminRoleFinanceDept(user.role_name, user.department) || isAdminRoleAuditDept(user.role_name, user.department) || isFinanceManager(user.role_name, user.department) 
            ? data.filter((r) => PENDING_STATUSES.includes(r.status))
            : data.filter((r) =>
                r.department_name === user.department && PENDING_STATUSES.includes(r.status)
              )
        
        case 'completed-my':
          return data.filter((r) =>
            r.user_requested === user.id && COMPLETED_STATUSES.includes(r.status)
          )
        
        case 'completed-dept':
          // ✅ Admin/Management dept with dept role sees all completed data
          if (adminMgmt) return data.filter((r) => COMPLETED_STATUSES.includes(r.status))

          return isAdminRoleAdminDept(user.role_name, user.department) || isAdminRoleFinanceDept(user.role_name, user.department) || isAdminRoleAuditDept(user.role_name, user.department) || isFinanceManager(user.role_name, user.department) 
            ? data.filter((r) => COMPLETED_STATUSES.includes(r.status))
            : data.filter((r) =>
                r.department_name === user.department && COMPLETED_STATUSES.includes(r.status)
              )
        
        default:
          return data
      }
    })()
  
    if (yr)   result = result.filter((r) => new Date(r.created_on).getFullYear().toString() === yr)
    if (mn)   result = result.filter((r) => new Date(r.created_on).getMonth() === months.indexOf(mn))
    if (dept) result = result.filter((r) => r.department_name.toLowerCase() === dept.toLowerCase())
  
    setFilteredData(result)
  }
  const applyFilters = () => {
    if (!loggedInUser) return
    runFilters(selectedType, year, month, department, imprestData, loggedInUser)
  }

  const resetFilters = () => {
    setYear('2026'); setMonth(''); setDepartment('')
    if (loggedInUser) runFilters(selectedType, '2026', '', '', imprestData, loggedInUser)
  }

  const handleTypeChange = (index: number) => {
    setSelectedType(index)
    if (loggedInUser) runFilters(index, year, month, department, imprestData, loggedInUser)
  }

  // ── Action menu ───────────────────────────────────────────────────────────
  const handleMenuOpen = (e: React.MouseEvent<HTMLElement>, row: ImprestRow) => {
    setAnchorEl(e.currentTarget)
    setSelectedRow(row)
  }
  const handleMenuClose = () => { setAnchorEl(null); setSelectedRow(null) }

  const handleView = () => {
    if (!selectedRow) return
    router.push(`/imprest/view/${selectedRow.imprest_id}`)
    handleMenuClose()
  }

  const handleEdit = () => {
    if (!selectedRow || !loggedInUser) return
    router.push(`/imprest/edit/${selectedRow.imprest_id}`)
    handleMenuClose()
  }
  const handleCreateClick = () => {
  // const activeImprest = imprestData.find(
  //   (r) =>
  //     r.user_requested === loggedInUser?.id &&
  //     !['Completed', 'Cancelled', 'HODRejected', 'FinanceRejected'].includes(r.status)
  // )

  // if (activeImprest) {
  //   alert(`Active Imprest already exists (${activeImprest.request_no}) — Status: ${activeImprest.status}. Complete it first.`)
  //   return
  // }

  router.push('/imprest/new_reqest')
}

  const handleDelete = async () => {
    if (!selectedRow || !loggedInUser) return
    if (!window.confirm('Are you sure you want to delete this request?')) {
      handleMenuClose()
      return
    }
    try {
      await axios.delete(`${ApiUrl}/imprest/${selectedRow.imprest_id}/`)
      fetchImprestData()
    } catch (err) {
      console.error(err)
      alert('Failed to delete request.')
    }
    handleMenuClose()
  }

  const departmentOptions = Array.from(new Set(imprestData.map((r) => r.department_name)))

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
      <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />

      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        <Header />

        <Box sx={{ flexGrow: 1, overflow: 'auto' }}>
          <Box sx={{ p: 3 }}>
            <Paper elevation={0} sx={{ p: 3, borderRadius: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>

              {/* ── Gradient Header ── */}
              <Box sx={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                mb: 3, background: 'linear-gradient(90deg, #F97316 0%, #000000 100%)',
                p: 2.5, borderRadius: 1, mx: -3, mt: -3,
              }}>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 600, color: 'white' }}>
                    Imprest Requests
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                    {loggedInUser
                      ? `${loggedInUser.user_name} — ${loggedInUser.department} — ${loggedInUser.role_name}`
                      : 'Loading...'}
                  </Typography>
                </Box>

                {loggedInUser?.permissions?.can_create_imprest && loggedInUser?.department !== 'Audit' && (
                  <Button
                    sx={{ bgcolor: 'white', color: '#1A1A1A', textTransform: 'none', fontWeight: 600, '&:hover': { bgcolor: '#F5F5F5' } }}
                    onClick={handleCreateClick}

                  >
                    Create Imprest +
                  </Button>
                )}
              </Box>

              {/* ── Select Type — sirf role ke hisab se tabs ── */}
              <Box sx={{ mb: 3 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5 }}>Select Type</Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {visibleTypes.map((type, index) => (
                    <Button
                      key={index}
                      variant={selectedType === index ? 'contained' : 'outlined'}
                      onClick={() => handleTypeChange(index)}
                      sx={{
                        textTransform: 'none', borderRadius: 1.5, px: 2.5, py: 0.8,
                        fontSize: '0.875rem', fontWeight: 500,
                        ...(selectedType === index
                          ? { bgcolor: type.color, color: 'white', '&:hover': { bgcolor: type.color, opacity: 0.9 } }
                          : { borderColor: type.color, color: type.color, '&:hover': { bgcolor: `${type.color}10` } }),
                      }}
                    >
                      {type.label}
                    </Button>
                  ))}
                </Box>
              </Box>

              {/* ── Filters ── */}
              <Box sx={{ mb: 3 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5 }}>Filter By</Typography>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                  <TextField select size="small" label="Year" value={year}
                    onChange={(e) => setYear(e.target.value)} sx={{ minWidth: 140 }}>
                    {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
                  </TextField>

                  <TextField select size="small" label="Month" value={month}
                    onChange={(e) => setMonth(e.target.value)} sx={{ minWidth: 150 }}>
                    <MenuItem value="">All Months</MenuItem>
                    {months.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
                  </TextField>

                  <TextField select size="small" label="Department" value={department}
                    onChange={(e) => setDepartment(e.target.value)} sx={{ minWidth: 170 }}>
                    <MenuItem value="">All Departments</MenuItem>
                    {departmentOptions.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
                  </TextField>

                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button variant="outlined" onClick={resetFilters} sx={{ textTransform: 'none' }}>Reset</Button>
                    <Button variant="contained"
                      sx={{ bgcolor: '#FF6B35', '&:hover': { bgcolor: '#e55a25' }, textTransform: 'none' }}
                      onClick={applyFilters}>
                      Search
                    </Button>
                  </Box>
                </Box>
                <Typography variant="caption" sx={{ color: '#888', mt: 1, display: 'block' }}>
                  Showing {filteredData.length} of {imprestData.length} records
                  {loggedInUser && <> &nbsp;·&nbsp; Type: <strong>{visibleTypes[selectedType]?.label}</strong></>}
                </Typography>
              </Box>

              {/* ── Table ── */}
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2 }}>Dashboard</Typography>

              <TableContainer>
                <Table>
                  <TableHead sx={{ bgcolor: '#F9FAFB' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Request No.</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Request Date</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Department</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Requested By</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Project</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                    </TableRow>
                  </TableHead>

                  <TableBody>
                    {filteredData.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} align="center" sx={{ py: 6, color: '#888' }}>
                          No records found for the selected filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredData.map((row) => (
                        <TableRow key={row.imprest_id} hover>
                          <TableCell sx={{ fontWeight: 500 }}>{row.request_no}</TableCell>
                          <TableCell>
                            {new Date(row.created_on).toLocaleDateString('en-GB', {
                              day: '2-digit', month: 'short', year: 'numeric',
                            })}
                          </TableCell>
                          <TableCell>{row.department_name}</TableCell>
                          <TableCell>{row.user_requested_name}</TableCell>
                          <TableCell>
                            <Chip
                              label={row.status_display || row.status}
                              size="small"
                              sx={{ ...statusChipStyle(row.status), fontWeight: 500, fontSize: '0.75rem' }}
                            />
                          </TableCell>
                          <TableCell>{row.project_name}</TableCell>
                          <TableCell>
                            <IconButton size="small" onClick={(e) => handleMenuOpen(e, row)}>
                              <MoreVertIcon fontSize="small" />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              {/* ── Action Menu — role + status ke hisab se ── */}
              <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>

                {/* View — sab dekh sakte hain */}
                <MenuItemComponent onClick={handleView}>
                  <ViewIcon sx={{ fontSize: 18, mr: 1 }} /> View
                </MenuItemComponent>

                {/* Edit — sirf tabhi dikhao jab canEdit true ho */}
                {selectedRow && loggedInUser && canEdit(selectedRow, loggedInUser) && (
                  <MenuItemComponent onClick={handleEdit}>
                    <EditIcon sx={{ fontSize: 18, mr: 1 }} />
                    {getEditLabel(selectedRow.status)}
                  </MenuItemComponent>
                )}

                {/* Delete — sirf tabhi dikhao jab canDelete true ho */}
                {selectedRow && loggedInUser && canDelete(selectedRow, loggedInUser) && (
                  <MenuItemComponent onClick={handleDelete} sx={{ color: '#EF5350' }}>
                    <DeleteIcon sx={{ fontSize: 18, mr: 1 }} /> Delete
                  </MenuItemComponent>
                )}

              </Menu>

            </Paper>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}