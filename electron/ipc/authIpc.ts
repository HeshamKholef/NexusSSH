import { ipcMain } from 'electron';
import QRCode from 'qrcode';
import { AuthService } from '../services/AuthService';

export function registerAuthIpc(): void {
  const auth = AuthService.getInstance();

  ipcMain.handle('auth:getStatus', async () => {
    return auth.getSecurityStatus();
  });

  ipcMain.handle(
    'auth:verify',
    async (_, { password, code2Fa }: { password?: string; code2Fa?: string }) => {
      const status = auth.getSecurityStatus();

      if (status.isLockEnabled) {
        if (!password) {
          return { success: false, error: 'Password is required' };
        }
        const validPassword = auth.verifyMasterPassword(password);
        if (!validPassword) {
          return { success: false, error: 'Incorrect master password' };
        }
      }

      if (status.is2FaEnabled) {
        if (!code2Fa) {
          return { success: false, error: '2FA authentication code is required' };
        }
        const valid2Fa = auth.verifyLogin2Fa(code2Fa);
        if (!valid2Fa) {
          return { success: false, error: 'Invalid 2FA code. Please check your Authenticator app.' };
        }
      }

      return { success: true };
    }
  );

  ipcMain.handle('auth:setPassword', async (_, { password }: { password: string }) => {
    try {
      auth.setMasterPassword(password);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle(
    'auth:disablePassword',
    async (_, { currentPassword }: { currentPassword: string }) => {
      const ok = auth.disableMasterPassword(currentPassword);
      if (!ok) {
        return { success: false, error: 'Incorrect password' };
      }
      return { success: true };
    }
  );

  ipcMain.handle('auth:generate2Fa', async () => {
    const { secret, otpauthUrl } = auth.generate2FaSecret();
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
      margin: 1,
      color: {
        dark: '#00f0ff',
        light: '#08090f',
      },
    });
    return { secret, qrDataUrl };
  });

  ipcMain.handle(
    'auth:enable2Fa',
    async (_, { secret, verificationCode }: { secret: string; verificationCode: string }) => {
      const ok = auth.enable2Fa(secret, verificationCode);
      if (!ok) {
        return { success: false, error: 'Invalid 6-digit code. Please try again.' };
      }
      return { success: true };
    }
  );

  ipcMain.handle('auth:disable2Fa', async () => {
    auth.disable2Fa();
    return { success: true };
  });
}
