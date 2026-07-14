
'use client'

import React, { useEffect, useState } from 'react'
import { Box, Typography, Avatar, Button } from '@mui/material'
import { useRouter } from 'next/navigation'

export default function Footer() {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    const storedUser = localStorage.getItem('user')
    if (storedUser) {
      setUser(JSON.parse(storedUser))
    }
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    router.push('/login') // apna login route yaha check kar lena
  }

  const userName =
    user?.full_name ||
    user?.name ||
    user?.username ||
    'Guest User'

  const userEmail = user?.email || 'No Email'

  return (
    <Box
      sx={{
        backgroundColor: '#FFFFFF',
        borderTop: '1px solid #E5E7EB',
        px: 3,
        py: 2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 2,
      }}
    >
      {/* Left side - User Info */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Avatar sx={{ width: 40, height: 40, bgcolor: '#1976d2' }}>
          {userName?.charAt(0)?.toUpperCase()}
        </Avatar>

        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {userName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {userEmail}
          </Typography>
        </Box>
      </Box>

      {/* Right side - Footer text + Logout */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Typography variant="caption" color="text.secondary">
          © 2026 KNBS. All rights reserved.
        </Typography>

        <Button
          variant="outlined"
          color="error"
          size="small"
          onClick={handleLogout}
          sx={{
            textTransform: 'none',
            borderRadius: 2,
          }}
        >
          Logout
        </Button>
      </Box>
    </Box>
  )
}