'use client'

import React, { useEffect, useState } from 'react'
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
  CircularProgress,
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

// ─── Types ────────────────────────────────────────────────────────────────────
interface SurrenderRow {
  imprest_id: number
  request_no: string
  user_requested: number
  user_requested_name: string
  user_entered_name: string
  department: number
  department_name: string
  project_name: string
  status: string
  status_display: string
  created_on: string
}

interface LoggedInUser {
  user_id: number
  department_id: number
  department_name: string
  name: string
  role: string // 'user' | 'department' | 'manager' | 'admin' | 'finance' | 'finance_manager' | 'director'
  individual_role: string,
  department_role: string
}

// ─── Constants ────────────────────────────────────────────────────────────────
// Docs: Surrender list shows imprests that are FinanceApproved
// Status flow: FinanceApproved → Surrendered → FMApproved → Completed / Rejected
const SURRENDER_VISIBLE_STATUSES = [
  'FinanceApproved',
  'Draft',
  'Surrendered',
  'Approved',
  'Completed',
  'Rejected',
]

const PENDING_STATUSES = ['FinanceApproved', 'Draft', 'Surrendered', 'Approved', 'Rejected']
const COMPLETED_STATUSES = ['Completed']

// Roles that can see ALL imprests (docs: Admin, Finance, Finance Manager, Director)
// const ALL_ACCESS_ROLES = ['admin', 'finance', 'finance_manager', 'director']
const ALL_ACCESS_ROLES = ['admin', 'finance', 'finance_manager', 'finance manager', 'director', 'managing_director', 'managing director']

const requestTypes = [
  { label: 'My Pending Surrender', color: '#FF6B35', key: 'pending-my' },
  { label: 'My Completed Surrender', color: '#4CAF50', key: 'completed-my' },
]

const years = ['2024', '2025', '2026']
const months = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

// ─── Chip colour ──────────────────────────────────────────────────────────────
const statusChipStyle = (status: string) => {
  if (COMPLETED_STATUSES.includes(status)) {
    return { bgcolor: '#E8F5E9', color: '#4CAF50' }
  }
  if (status === 'Rejected') {
    return { bgcolor: '#FEECEC', color: '#EF5350' }
  }
  if (status === 'Approved') {
    return { bgcolor: '#E3F2FD', color: '#1976D2' }
  }
  if (status === 'Surrendered') {
    return { bgcolor: '#FFF8E1', color: '#FF9800' }
  }
  return { bgcolor: '#FFF3E0', color: '#FF9800' }
}

const getDisplayStatus = (status: string) => {
  const map: Record<string, string> = {
    FinanceApproved: 'Finance Approved',
    Draft: 'Draft',
    Surrendered: 'Surrendered',
    Approved: 'Approved',
    Completed: 'Completed',
    Rejected: 'Rejected',
  }
  return map[status] || status
}

// ─── Role-based visibility filter (per docs) ─────────────────────────────────
// i.   User who requested → sees his imprests
// ii.  Department role → sees department imprests
// iii. Manager → sees his department imprests
// iv.  Admin, Finance, Finance Manager, Director → see all
// const applyRoleVisibilityFilter = (
//   data: SurrenderRow[],
//   user: LoggedInUser
// ): SurrenderRow[] => {
//   // Only show imprests that are in surrender workflow
//   const visible = data.filter((r) => SURRENDER_VISIBLE_STATUSES.includes(r.status))

//   if (ALL_ACCESS_ROLES.includes(user.role)) {
//     return visible
//   }

//   if (user.role === 'department' || user.role === 'manager') {
//     return visible.filter((r) => r.department === user.department_id)
//   }

//   // Default: regular user sees only his own
//   return visible.filter((r) => r.user_requested === user.user_id)
// }

const applyRoleVisibilityFilter = (
  data: SurrenderRow[],
  user: LoggedInUser
): SurrenderRow[] => {

  const visible = data.filter(r =>
    SURRENDER_VISIBLE_STATUSES.includes(r.status)
  )

  // Department role takes precedence
  const role =
    user.department_role?.trim() !== ""
      ? user.department_role.toLowerCase()
      : user.individual_role.toLowerCase()

  const department = user.department_name.toLowerCase()

  if((department === 'admin' || department === 'management') && role !== 'user') {
    return visible
  }

  switch (role) {

    case "admin":
      if(department === 'admin' || department === 'management' || department === 'finance' || department === 'audit') {
        return visible
      }

      return visible.filter(
        r => r.department === user.department_id
      )
    case "director":
    case "finance":
    case "finance manager":
      return visible

    case "manager":
      // Finance manager gets all departments
      if (department === "finance") {
        return visible
      }

      // Other managers see only their department
      return visible.filter(
        r => r.department === user.department_id
      )

    case "user":
      // Department role = User
      // if (user.department_role) {
      //   // Finance department user
      //   // if (department === "finance") {
      //   //   return visible
      //   // }

      //   // Other department users
      //   return visible.filter(
      //     r => r.department === user.department_id
      //   )
      // }

      // Individual user
      return visible.filter(
        r => r.user_requested === user.user_id
      )

    case "viewer":
      return visible

    default:
      return []
  }
}

// ─── Type filter (Pending / Completed) ───────────────────────────────────────
const applyTypeFilter = (
  data: SurrenderRow[],
  typeKey: string,
  user: LoggedInUser
): SurrenderRow[] => {
  const roleFiltered = applyRoleVisibilityFilter(data, user)

  switch (typeKey) {
    case 'pending-my':
      return roleFiltered.filter((r) => PENDING_STATUSES.includes(r.status))
    case 'completed-my':
      return roleFiltered.filter((r) => COMPLETED_STATUSES.includes(r.status))
    default:
      return roleFiltered
  }
}

const ApiUrl = process.env.NEXT_PUBLIC_API_URL

// ─── Component ────────────────────────────────────────────────────────────────
export default function SurrenderRequestPage() {
  const router = useRouter()

  const [allData, setAllData] = useState<SurrenderRow[]>([])
  const [filteredData, setFilteredData] = useState<SurrenderRow[]>([])
  const [loading, setLoading] = useState(false)
  const [loggedInUser, setLoggedInUser] = useState<LoggedInUser | null>(null)

  const [selectedMenu, setSelectedMenu] = useState('Surrender')
  const [selectedType, setSelectedType] = useState(0)

  const [year, setYear] = useState('2026')
  const [month, setMonth] = useState('')
  const [department, setDepartment] = useState('')

  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const [selectedRow, setSelectedRow] = useState<SurrenderRow | null>(null)

  // ── Load logged in user from localStorage ─────────────────────────────────
  // useEffect(() => {
  //   const storedUser = localStorage.getItem('user')
  //   if (storedUser) {
  //     const user = JSON.parse(storedUser)
  //     setLoggedInUser({
  //       user_id: user.id,
  //       department_id: user.department_id || user.department,
  //       department_name: user.department,
  //       name: user.user_name,
  //       role: user.role || 'user',
  //     })
  //   }
  // }, [])
  useEffect(() => {
    const storedUser = localStorage.getItem('user')
    if (storedUser) {
      const u = JSON.parse(storedUser)
      
      // ✅ individual_role se lo aur lowercase karo matching ke liye
      const rawRole = u.role_details?.role_name || u.individual_role || u.department_role || 'user'
      const role = rawRole.toLowerCase().replace(' ', '_') // "Finance Manager" → "finance_manager"
      
      console.log('✅ Surrender role:', role) // debug
      
      setLoggedInUser({
        user_id:         u.id,
        department_id:   u.department_id || u.department,
        department_name: u.department,
        name:            u.user_name,
        role:            role,  // ✅ "admin", "finance_manager" etc
        individual_role: u.individual_role,
        department_role:  u.department_role,
      })
    }
  }, [])
  // ── Fetch imprest data ─────────────────────────────────────────────────────
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        const res = await fetch(`${ApiUrl}/imprest/`)
        const data = await res.json()
        setAllData(data)
      } catch (err) {
        console.error('Error fetching surrender data:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  // ── Re-apply filters when data or user loads ──────────────────────────────
  useEffect(() => {
    if (!loggedInUser) return
    runFilters(selectedType, year, month, department, allData, loggedInUser)
  }, [allData, loggedInUser])

  // ── Core filter function ───────────────────────────────────────────────────
  const runFilters = (
    typeIndex: number,
    yr: string,
    mn: string,
    dept: string,
    data: SurrenderRow[],
    user: LoggedInUser
  ) => {
    let result = applyTypeFilter(data, requestTypes[typeIndex].key, user)

    if (yr) {
      result = result.filter(
        (r) => new Date(r.created_on).getFullYear().toString() === yr
      )
    }

    if (mn) {
      const monthIndex = months.indexOf(mn)
      result = result.filter(
        (r) => new Date(r.created_on).getMonth() === monthIndex
      )
    }

    if (dept) {
      result = result.filter(
        (r) => r.department_name.toLowerCase() === dept.toLowerCase()
      )
    }

    setFilteredData(result)
  }

  const applyFilters = () => {
    if (!loggedInUser) return
    runFilters(selectedType, year, month, department, allData, loggedInUser)
  }

  const resetFilters = () => {
    setYear('2026')
    setMonth('')
    setDepartment('')
    if (loggedInUser) runFilters(selectedType, '2026', '', '', allData, loggedInUser)
  }

  const handleTypeChange = (index: number) => {
    setSelectedType(index)
    if (loggedInUser) runFilters(index, year, month, department, allData, loggedInUser)
  }

  // ── Department dropdown built from role-filtered data ─────────────────────
  const departmentOptions = loggedInUser
    ? Array.from(
        new Set(
          applyRoleVisibilityFilter(allData, loggedInUser).map((r) => r.department_name)
        )
      )
    : []

  // ── Action menu helpers ────────────────────────────────────────────────────
  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, row: SurrenderRow) => {
    setAnchorEl(event.currentTarget)
    setSelectedRow(row)
  }

  const handleMenuClose = () => {
    setAnchorEl(null)
    setSelectedRow(null)
  }

  const handleView = () => {
    if (!selectedRow) return
    router.push(`/surrender/view/${selectedRow.imprest_id}`)
    handleMenuClose()
  }

 

  const handleDelete = async () => {
    if (!selectedRow) return
    if (!window.confirm('Are you sure you want to delete this surrender?')) return
    try {
      await fetch(`${ApiUrl}/imprest/${selectedRow.imprest_id}/`, {
        method: 'DELETE',
      })
      setAllData((prev) => prev.filter((r) => r.imprest_id !== selectedRow.imprest_id))
    } catch (err) {
      console.error('Delete failed:', err)
    }
    handleMenuClose()
  }

  
 

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
      <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />

      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Header />

        <Box sx={{ flexGrow: 1, overflow: 'auto' }}>
          <Box sx={{ p: 3 }}>
            <Paper elevation={0} sx={{ p: 3, borderRadius: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>

              {/* ── Gradient Header ── */}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: 3,
                  background: 'linear-gradient(90deg, #F97316 0%, #000000 100%)',
                  p: 2.5,
                  borderRadius: 1,
                  mx: -3,
                  mt: -3,
                }}
              >
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 600, color: 'white' }}>
                    Surrender Requests
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                    {loggedInUser
                      ? `Logged in as: ${loggedInUser.name} — ${loggedInUser.department_name}`
                      : 'Loading...'}
                  </Typography>
                </Box>
              </Box>

              {/* ── Select Type ── */}
              <Box sx={{ mb: 3 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5 }}>
                  Select Type
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {requestTypes.map((type, index) => (
                    <Button
                      key={index}
                      variant={selectedType === index ? 'contained' : 'outlined'}
                      onClick={() => handleTypeChange(index)}
                      sx={{
                        textTransform: 'none',
                        borderRadius: 1.5,
                        px: 2.5,
                        py: 0.8,
                        fontSize: '0.875rem',
                        fontWeight: 500,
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

              {/* ── Filter By ── */}
              <Box sx={{ mb: 3 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5 }}>
                  Filter By
                </Typography>

                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                  <TextField
                    select size="small" label="Year" value={year}
                    onChange={(e) => setYear(e.target.value)}
                    sx={{ minWidth: 140 }}
                  >
                    {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
                  </TextField>

                  <TextField
                    select size="small" label="Month" value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    sx={{ minWidth: 150 }}
                  >
                    <MenuItem value="">All Months</MenuItem>
                    {months.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
                  </TextField>

                  {/* Department filter — only shown to roles that can see multiple depts */}
                  {loggedInUser && (ALL_ACCESS_ROLES.includes(loggedInUser.role) || loggedInUser.role === 'manager' || loggedInUser.role === 'department') && (
                    <TextField
                      select size="small" label="Department" value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      sx={{ minWidth: 170 }}
                    >
                      <MenuItem value="">All Departments</MenuItem>
                      {departmentOptions.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
                    </TextField>
                  )}

                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button variant="outlined" onClick={resetFilters}>Reset</Button>
                    <Button
                      variant="contained"
                      sx={{ bgcolor: '#FF6B35', '&:hover': { bgcolor: '#e55a25' } }}
                      onClick={applyFilters}
                    >
                      Search
                    </Button>
                  </Box>
                </Box>

                <Typography variant="caption" sx={{ color: '#888', mt: 1, display: 'block' }}>
                  Showing {filteredData.length} of {allData.length} records
                  &nbsp;·&nbsp; Type: <strong>{requestTypes[selectedType].label}</strong>
                </Typography>
              </Box>

              {/* ── Table ── */}
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2 }}>
                Dashboard
              </Typography>

              <TableContainer>
                <Table>
                  <TableHead sx={{ bgcolor: '#F9FAFB' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Imprest Number</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Request Date</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Requested By</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Entered By</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Department</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                    </TableRow>
                  </TableHead>

                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                          <CircularProgress size={24} sx={{ color: '#FF6B35' }} />
                        </TableCell>
                      </TableRow>
                    ) : filteredData.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} align="center" sx={{ py: 4, color: '#888' }}>
                          No records found for the selected filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredData.map((row) => (
                        <TableRow key={row.imprest_id} hover>
                          <TableCell>{row.request_no}</TableCell>
                          <TableCell>
                            {new Date(row.created_on).toLocaleDateString('en-GB', {
                              day: '2-digit', month: 'short', year: 'numeric',
                            })}
                          </TableCell>
                          <TableCell>{row.user_requested_name}</TableCell>
                          <TableCell>{row.user_entered_name}</TableCell>
                          <TableCell>{row.department_name}</TableCell>
                          <TableCell>
                            <Chip
                              label={getDisplayStatus(row.status)}
                              size="small"
                              sx={{
                                ...statusChipStyle(row.status),
                                fontWeight: 500,
                                fontSize: '0.75rem',
                              }}
                            />
                          </TableCell>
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

              {/* ── Action Menu ── */}
              <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>
                <MenuItemComponent onClick={handleView}>
                  <ViewIcon sx={{ fontSize: 18, mr: 1 }} /> View
                </MenuItemComponent>

                {/* Edit only shown if allowed per workflow */}
                {/* {selectedRow && canEdit(selectedRow) && (
                  <MenuItemComponent onClick={handleEdit}>
                    <EditIcon sx={{ fontSize: 18, mr: 1 }} /> Edit
                  </MenuItemComponent>
                )} */}

                {/* Delete only for Draft status by the requester */}
                {selectedRow &&
                  (selectedRow.status === 'Draft' || selectedRow.status === 'Rejected') &&
                  loggedInUser &&
                  selectedRow.user_requested === loggedInUser.user_id && (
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