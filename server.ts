import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';

// Load env variables
import dotenv from 'dotenv';
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API router for notifications
  app.post('/api/notify', async (req, res) => {
    const { girlName, selectedDay, selectedVenue, senderEmail, invitationId } = req.body;

    if (!senderEmail) {
      return res.status(400).json({ error: 'Sender email is required' });
    }

    try {
      console.log(`[Email Service] Preparing notification for sender: ${senderEmail}`);
      console.log(`- Girl Name: ${girlName || 'Someone special'}`);
      console.log(`- Day Selected: ${selectedDay}`);
      console.log(`- Venue Selected: ${selectedVenue}`);

      let transporter;
      let usingTestAccount = false;
      let previewUrl = '';

      // Check if custom SMTP is defined in env
      if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
        transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT || '587'),
          secure: process.env.SMTP_PORT === '465',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
          }
        });
      } else {
        // Fallback to auto-created Ethereal test account (real emails previewed in browser)
        console.log('[Email Service] Custom SMTP not specified. Creating Ethereal SMTP test account...');
        try {
          const testAccount = await nodemailer.createTestAccount();
          transporter = nodemailer.createTransport({
            host: testAccount.smtp.host,
            port: testAccount.smtp.port,
            secure: testAccount.smtp.secure,
            auth: {
              user: testAccount.user,
              pass: testAccount.pass
            }
          });
          usingTestAccount = true;
        } catch (err) {
          console.error('[Email Service] Failed to create Ethereal account, falling back to dry-run output.', err);
          return res.json({
            success: true,
            message: 'Notification logged successfully (dry run).',
            logged: { girlName, selectedDay, selectedVenue }
          });
        }
      }

      const emailSubject = `❤️ Your Date Invitation was Accepted!`;
      const displayName = girlName ? `${girlName}` : 'Someone special';
      const emailBodyHTML = `
        <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 30px; border-radius: 12px; background-color: #fff9fa; border: 1px solid #fecdd3; color: #4c0519;">
          <h1 style="text-align: center; color: #db2777; margin-bottom: 24px; font-weight: 300;">She Said YES! ❤️</h1>
          <p style="font-size: 16px; line-height: 1.6; color: #4c0519;">
            Congratulations! Your date invitation was accepted by <strong>${displayName}</strong>.
          </p>
          <div style="background-color: #ffffff; border-radius: 8px; padding: 20px; border: 1px dashed #fdb2b2; margin: 24px 0;">
            <p style="margin: 0 0 10px 0; font-size: 15px;">
              <strong>Recipient:</strong> ${displayName}
            </p>
            <p style="margin: 0 0 10px 0; font-size: 15px;">
              <strong>Selected Day:</strong> <span style="background-color: #fce7f3; padding: 2px 8px; border-radius: 4px; color: #be185d; font-weight: bold;">${selectedDay}</span>
            </p>
            <p style="margin: 0 0 10px 0; font-size: 15px;">
              <strong>Selected Venue:</strong> <span style="background-color: #fdf2f8; padding: 2px 8px; border-radius: 4px; color: #db2777; font-weight: bold;">${selectedVenue}</span>
            </p>
            <p style="margin: 0; font-size: 15px;">
              <strong>Time Accepted:</strong> ${new Date().toLocaleString()}
            </p>
          </div>
          <p style="font-size: 14px; color: #9d174d; text-align: center; margin-top: 30px;">
            Get ready for your beautiful date! ✨
          </p>
        </div>
      `;

      const fromAddress = process.env.SMTP_FROM || '"Date Invitation" <noreply@example.com>';

      const info = await transporter.sendMail({
        from: fromAddress,
        to: senderEmail,
        subject: emailSubject,
        html: emailBodyHTML,
        text: `She Said YES! ❤️\n\nCongratulations! Your date invitation was accepted by ${displayName}.\n\nSelected Day: ${selectedDay}\nSelected Venue: ${selectedVenue}\nTime: ${new Date().toLocaleString()}\n\nGet ready for your beautiful date!`
      });

      console.log('[Email Service] Email sent: %s', info.messageId);

      if (usingTestAccount) {
        previewUrl = nodemailer.getTestMessageUrl(info) || '';
        console.log('[Email Service] Ethereal Preview URL: %s', previewUrl);
      }

      return res.json({
        success: true,
        message: 'Notification sent successfully!',
        previewUrl,
        usingTestAccount
      });

    } catch (e: any) {
      console.error('[Email Service] Error delivering notification:', e);
      return res.status(500).json({ error: 'Failed to send email notification' });
    }
  });

  // Serve static UI / Dev config with Vite
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
