'use client'

import React, { useEffect, useState } from 'react'
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Box,
  Typography,
  Avatar,
  IconButton,
  Menu,
  MenuItem,
} from '@mui/material'
import {
  Dashboard as DashboardIcon,
  Assignment as SurrenderIcon,
  MoreVert as MoreVertIcon,
  Logout as LogoutIcon,
} from '@mui/icons-material'
import Link from 'next/link'
import PeopleIcon from '@mui/icons-material/People'
import HowToRegIcon from '@mui/icons-material/HowToReg'
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet'
import PaymentIcon from '@mui/icons-material/Payment'
import { useRouter } from 'next/navigation'

interface SidebarProps {
  selectedMenu: string
  onMenuSelect: (menu: string) => void
}

// const menuItems = [
//   { text: 'Dashboard', icon: <DashboardIcon />, path: '/dashboard' },
//   { text: 'Imprest', icon: <AccountBalanceWalletIcon />, path: '/imprest' },
//   { text: 'Payment Authorization', icon: <PaymentIcon />, path: '/payament/payment_authorization' },
//   { text: 'Surrender', icon: <SurrenderIcon />, path: '/surrender' },
//   { text: 'User Delegation', icon: <HowToRegIcon />, path: '/admin/userdelegation' },
//   { text: 'User Management', icon: <PeopleIcon />, path: '/admin/usermanagement' },
// ]

const menuItems = [
  {
    text: 'Dashboard',
    icon: <DashboardIcon />,
    path: '/dashboard'
  },
  {
    text: 'Imprest',
    icon: <AccountBalanceWalletIcon />,
    path: '/imprest',
  },
  {
    text: 'Payment Authorization',
    icon: <PaymentIcon />,
    path: '/payament/payment_authorization',
  },
  {
    text: 'Surrender',
    icon: <SurrenderIcon />,
    path: '/surrender',
  },
  {
    text: 'User Delegation',
    icon: <HowToRegIcon />,
    path: '/admin/userdelegation',
    showFor: {
      departments: ['admin', 'management'],
      roles: ['admin', 'manager'],
    },
  },
  {
    text: 'User Management',
    icon: <PeopleIcon />,
    path: '/admin/usermanagement',
    showFor: {
      departments: ['admin', 'management', 'audit'],
      roles: ['admin', 'manager'],
    },
  },
]

export default function Sidebar({ selectedMenu, onMenuSelect }: SidebarProps) {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)

  // useEffect(() => {
  //   const storedUser = localStorage.getItem('user')
  //   console.log(storedUser,"storedUser");
    
  //    if (storedUser) {
  //     const user = JSON.parse(storedUser)
  //     setUser({
  //       user_id: user.id,
  //       user_email: user.user_email || user.user_email,
  //       name: user.user_name,
  //       role: user.role || 'user',
  //     })
  //   }
  
  // }, [])

  useEffect(() => {
    const storedUser = localStorage.getItem('user');

    if (storedUser) {
      const parsedUser = JSON.parse(storedUser);

      setUser({
        user_id: parsedUser.id,
        user_email: parsedUser.user_email,
        name: parsedUser.user_name,
        role: parsedUser.individual_role,
        department: parsedUser.department,
        permissions: parsedUser.permissions || {},
        individual_role: parsedUser.individual_role,
        department_role: parsedUser.department_role,
      });
    }
  }, [])

  console.log(user, 'user')

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget)
  }

  const handleMenuClose = () => {
    setAnchorEl(null)
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    handleMenuClose()
    router.push('/login') // login page route check kar lena
  }

  const userName =
    user?.full_name ||
    user?.name ||
    user?.username ||
    'Guest User'

  const userEmail = user?.user_email || 'No Email'
  const userRole = user?.role || 'User'

  const visibleMenus = menuItems.filter((item) => {
    if (item.showFor) {
      const department = user?.department?.trim().toLowerCase() || ''
      const departmentRole = user?.department_role?.trim().toLowerCase() || ''
      const individualRole = user?.individual_role?.trim().toLowerCase() || ''

      const matchesDepartment = item.showFor.departments.includes(department)
      const matchesRole = item.showFor.roles.some((role) =>
        departmentRole.includes(role) || individualRole.includes(role)
      )

      return matchesDepartment && matchesRole
    }

    if (!item.permission) return true // Dashboard always visible

    return user?.permissions?.[item.permission]
  })

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: 260,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: 260,
          boxSizing: 'border-box',
          borderRight: '1px solid #E5E7EB',
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      {/* Top Logo */}
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Avatar sx={{ bgcolor: '#FF6B35', fontWeight: 700 }}>
            K
          </Avatar>
          <Box>
            <Typography fontWeight={600}>KNBS</Typography>
            <Typography variant="caption" color="text.secondary">
              {userRole}
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Menu */}
      <List sx={{ px: 2 }}>
        {visibleMenus.map((item) => (
          <ListItem key={item.text} disablePadding sx={{ mb: 0.5 }}>
            <ListItemButton
              component={Link}
              href={item.path}
              selected={selectedMenu === item.text}
              onClick={() => onMenuSelect(item.text)}
              sx={{
                borderRadius: 2,
                py: 1.2,
                '&.Mui-selected': {
                  backgroundColor: '#FFF4F0',
                  color: '#FF6B35',
                  '& .MuiListItemIcon-root': {
                    color: '#FF6B35',
                  },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 40 }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.text} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>

      {/* Spacer */}
      <Box sx={{ flexGrow: 1 }} />

      {/* Bottom User Profile */}
      <Box
        sx={{
          p: 2,
          borderTop: '1px solid #E5E7EB',
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        <Avatar sx={{ bgcolor: '#1976d2' }}>
          {userName?.charAt(0)?.toUpperCase()}
        </Avatar>

        <Box sx={{ flexGrow: 1, overflow: 'hidden' }}>
          <Typography fontSize={14} fontWeight={600} noWrap>
            {userName}
          </Typography>
          <Typography fontSize={12} color="text.secondary" noWrap>
            {userEmail}
          </Typography>
        </Box>

        <IconButton size="small" onClick={handleMenuOpen}>
          <MoreVertIcon fontSize="small" />
        </IconButton>

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          anchorOrigin={{
            vertical: 'top',
            horizontal: 'right',
          }}
          transformOrigin={{
            vertical: 'bottom',
            horizontal: 'right',
          }}
        >
          <MenuItem onClick={handleLogout}>
            <LogoutIcon fontSize="small" sx={{ mr: 1 }} />
            Logout
          </MenuItem>
        </Menu>
      </Box>
    </Drawer>
  )
}