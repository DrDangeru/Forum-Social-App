import React, { useState, useCallback } from 'react';
import { AuthState, AuthCredentials, User } from '../types/clientTypes';
import { api, ApiError } from './api';
import { AuthContext } from '../contexts/AuthContext';

// Default auth state
const defaultAuthState: AuthState = {
    user: null,
    isAuthenticated: false,
    loading: false,
    error: null
};

// Provider component
export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [authState, setAuthState] = useState<AuthState>(defaultAuthState);

    const login = useCallback(async (credentials: AuthCredentials): Promise<User> => {
        try {
            const data = await api.post('/api/auth/login', credentials);
            if (!data?.user) {
                throw new Error('User data not found in response');
            }

            const user = data.user;
            setAuthState({
                user,
                isAuthenticated: true,
                loading: false,
                error: null
            });

            return user;
        } catch (error) {
            if (error instanceof ApiError) {
                throw new Error(error.serverMessage || 'Login failed');
            }
            throw new Error('Login failed');
        }
    }, []);

    const logout = useCallback(() => {
        api.post('/api/auth/logout')
            .then(() => setAuthState(defaultAuthState))
            .catch(() => setAuthState(defaultAuthState));
    }, []);

    const register = useCallback(async (data: Omit<AuthCredentials, 'userId'> & { 
        firstName: string; 
        lastName: string;
        email: string;
    }): Promise<User> => {
        try {
            // Send registration data without userId (server will generate it)
            const result = await api.post('/api/auth/register', data);
            
            const user: User = {
                userId: String(result.userId), // Use server-generated userId
                username: data.username,
                email: data.email,
                passwordHash: '', // Don't store password hash on client
                firstName: data.firstName,
                lastName: data.lastName,
                avatarUrl: null,
                bio: null,
                region: null,
                createdAt: new Date().toISOString()
            };

            setAuthState({
                user,
                isAuthenticated: true,
                loading: false,
                error: null
            });
            
            return user;
        } catch (error) {
            if (error instanceof ApiError) {
                throw new Error(error.serverMessage || 'Registration failed');
            }
            throw new Error('Registration failed');
        }
    }, []);

    const value = {
        ...authState,
        login,
        logout,
        register
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}
