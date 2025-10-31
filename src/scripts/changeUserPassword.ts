import dotenv from 'dotenv';
import mongoose from 'mongoose';
import readline from 'node:readline';
import { connectToMongo } from '../config/mongoClient';
import User from '../models/userModal';

dotenv.config();

interface CLIArgs {
  id?: string;
  email?: string;
  password?: string;
  temporary?: boolean;
}

const USAGE = `
Change a user's password.

Options:
  --id=<userId>               Update by MongoDB _id.
  --email=<email>             Update by email address.
  --password=<password>       New password. Will prompt if omitted.
  --temporary=<true|false>    Mark password as temporary (default: false).

Examples:
  npm run change-password -- --id=664f4ffb6f2c0c3fbadb59a9 --password="NewP@ssw0rd"
  npm run change-password -- --email=user@example.com --temporary=true
`.trim();

function parseArgs(): CLIArgs {
  const args: CLIArgs = {};
  for (const token of process.argv.slice(2)) {
    if (token === '--help' || token === '-h') {
      console.log(USAGE);
      process.exit(0);
    }

    const [rawKey, ...rest] = token.split('=');
    const key = rawKey?.trim();
    const value = rest.join('=').trim();

    switch (key) {
      case '--id':
        args.id = value;
        break;
      case '--email':
        args.email = value;
        break;
      case '--password':
        args.password = value;
        break;
      case '--temporary':
        args.temporary = value.toLowerCase() === 'true';
        break;
      default:
        console.warn(`Unknown option: ${token}`);
    }
  }
  return args;
}

async function promptForPassword(): Promise<string> {
  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    }) as readline.Interface & {
      output?: NodeJS.WritableStream;
      stdoutMuted?: boolean;
      _writeToOutput?: (str: string) => void;
    };

    const output = rl.output ?? process.stdout;
    const originalWrite = rl._writeToOutput?.bind(rl);
    rl._writeToOutput = (stringToWrite: string) => {
      if (rl.stdoutMuted) {
        if (stringToWrite.includes('\n') || stringToWrite.includes('\r')) {
          output.write('\n');
        } else {
          output.write('*');
        }
      } else if (originalWrite) {
        originalWrite(stringToWrite);
      } else {
        output.write(stringToWrite);
      }
    };

    rl.stdoutMuted = false;
    rl.question('Enter new password: ', (answer) => {
      rl.stdoutMuted = false;
      output.write('\n');
      rl.close();
      if (!answer) {
        reject(new Error('Password cannot be empty.'));
      } else {
        resolve(answer);
      }
    });
    rl.stdoutMuted = true;
  });
}

async function main(): Promise<void> {
  const args = parseArgs();

  if (!args.id && !args.email) {
    console.error('Either --id or --email is required.');
    console.error(USAGE);
    process.exit(1);
  }

  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is not defined. Set it in your environment or .env file.');
    process.exit(1);
  }

  try {
    await connectToMongo();

    if (!args.password) {
      args.password = await promptForPassword();
    }

    const query = args.id ? { _id: args.id } : { emailId: args.email };

    const user = await User.findOne(query).select('+password');
    if (!user) {
      console.error('User not found.');
      process.exit(1);
    }

    user.password = args.password;
    user.isPasswordTemporary = args.temporary ?? false;
    user.passwordChangedAt = new Date();

    await user.save();

    console.log('Password updated successfully for user:', {
      id: user.id,
      email: user.emailId,
      temporary: user.isPasswordTemporary,
    });
  } catch (error) {
    console.error('Failed to update password:', (error as Error).message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

main().catch((error) => {
  console.error('Unhandled error:', error);
  process.exit(1);
});
