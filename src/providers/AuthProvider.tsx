import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router';
import type { User, AuthState, AuthCredentials } from '../types/clientTypes';
import { AuthContext } from '../contexts/AuthContext';
import { api, apiErrorMessage } from '../lib/api';

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [authState, setAuthState] = useState<AuthState>({
        user: null,
        isAuthenticated: false,
        loading: true,
        error: null
    });
    const navigate = useNavigate();

    // Check auth status on mount
    useEffect(() => {
        const checkAuth = async () => {
            try {
                const data = await api.get('/api/auth/me');
                if (data?.user) {
                    setAuthState({
                        user: data.user,
                        isAuthenticated: true,
                        loading: false,
                        error: null
                    });
                } else {
                    setAuthState(prev => ({ ...prev, loading: false }));
                }
            } catch {
                setAuthState(prev => ({ ...prev, loading: false }));
            }
        };
        
        checkAuth();
    }, []);

    const login = useCallback(async (credentials: AuthCredentials): Promise<User> => {
        try {
            setAuthState(prev => ({ ...prev, loading: true, error: null }));
            const data = await api.post('/api/auth/login', credentials);
            
            if (!data?.user) {
                throw new Error('User data not found in response');
            }

            const { user } = data;
            
            setAuthState({
                user,
                isAuthenticated: true,
                loading: false,
                error: null
            });

            return user;
        } catch (error) {
            const errorMessage = apiErrorMessage(error, 'Login failed');
                
            setAuthState(prev => ({ ...prev, loading: false, error: errorMessage }));
            throw new Error(errorMessage);
        }
    }, []);

    const logout = useCallback(async () => {
        try {
            await api.post('/api/auth/logout');
        } finally {
            setAuthState({
                user: null,
                isAuthenticated: false,
                loading: false,
                error: null
            });
            navigate('/login');
        }
    }, [navigate]);

    const register = useCallback(
        async (data: Omit<AuthCredentials, 'userId'> & { 
            firstName: string; 
            lastName: string; 
            email: string 
        }): Promise<User> => {
            try {
                setAuthState(prev => ({ ...prev, loading: true, error: null }));
                const result = await api.post('/api/auth/register', data);

                if (!result?.user) {
                    throw new Error('User data not found in response');
                }

                const { user } = result;
                
                setAuthState({
                    user,
                    isAuthenticated: true,
                    loading: false,
                    error: null
                });

                return user;
            } catch (error) {
                const errorMessage = apiErrorMessage(error, 'Registration failed');
                    
                setAuthState(prev => ({ ...prev, loading: false, error: errorMessage }));
                throw new Error(errorMessage);
            }
        }, 
        []
    );

    return (
        <AuthContext.Provider value={{ ...authState, login, logout, register }}>
            {children}
        </AuthContext.Provider>
    );
}
