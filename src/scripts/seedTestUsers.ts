import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectToMongo } from '../config/mongoClient';
import User from '../models/userModal';

dotenv.config();

interface RawUser {
  name: string;
  designation: string;
  department: string;
  location: string;
  email: string;
  mobile?: string;
  workPhone?: string;
}

interface ParsedName {
  firstName: string;
  middleName?: string;
  lastName: string;
}

const DEFAULT_COUNTRY_CODE = process.env.TEST_USER_COUNTRY_CODE ?? '+91';

const rawUsers: RawUser[] = [
  {
    name: 'Aakanksha Shah',
    designation: 'Business Analyst',
    department: 'BA',
    location: 'Ahmedabad',
    email: 'aakanksha.shah@hops.healthcare',
    mobile: '9624589365',
  },
  {
    name: 'Akshaykumar Thummar',
    designation: 'Design Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'akshaykumar.thummar@projectkmt.com',
    mobile: '8154818546',
  },
  {
    name: 'Anandgiri Goswami',
    designation: 'Pantry Manager',
    department: 'HR/Adm/Acc',
    location: 'Ahmedabad',
    email: 'ag2972598@gmail.com',
    mobile: '9978837546',
  },
  {
    name: 'Anant Babu Barkunta',
    designation: 'Sr. Sales Executive',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'anant.barkunta@projectkmt.com',
    mobile: '9833052418',
    workPhone: '8850171087',
  },
  {
    name: 'Arjun Maru',
    designation: 'Creative Head',
    department: 'Designer',
    location: 'Ahmedabad',
    email: 'arjun.maru@hops.healthcare',
    mobile: '9726781393',
  },
  {
    name: 'Avani Solanki',
    designation: 'Junior Python Developer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'avani.solanki@projectkmt.com',
    mobile: '8128033950',
  },
  {
    name: 'Bhumi Panchal',
    designation: 'Jr. QC Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'bhumi.panchal@projectkmt.com',
    mobile: '9726295536',
  },
  {
    name: 'Chintan Patel',
    designation: 'Lead Medical Device Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'chintan.patel@projectkmt.com',
    mobile: '9998239265',
  },
  {
    name: 'Darshkumar Parmar',
    designation: 'Production Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'darsh.parmar@projectkmt.com',
    mobile: '9054791901',
  },
  {
    name: 'Dhwani Mistry',
    designation: 'Quality & Data Research Analyst - Biomedical Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'dhwani.mistry@projectkmt.com',
    mobile: '7567116200',
  },
  {
    name: 'Dinesh Damodar',
    designation: 'Medical Device Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'dinesh.damodar@projectkmt.com',
    mobile: '9898438137',
  },
  {
    name: 'Dinesh Patel',
    designation: 'Lead Product Specialist',
    department: 'BA',
    location: 'Ahmedabad',
    email: 'dinesh.patel@hops.healthcare',
    mobile: '9924031900',
    workPhone: '9924031900',
  },
  {
    name: 'Disha Sudra',
    designation: 'Embedded Firmware Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'disha.sudra@projectkmt.com',
    mobile: '6352144282',
  },
  {
    name: 'Falgun Gandhi',
    designation: 'Driver',
    department: 'HR/Adm/Acc',
    location: 'Ahmedabad',
    email: 'falgungandhi678@gmail.com',
    mobile: '9586553322',
    workPhone: '9427553322',
  },
  {
    name: 'Hardik Chauhan',
    designation: 'Sr. Software Engineer',
    department: 'Dev - Mobile App',
    location: 'Ahmedabad',
    email: 'hardik.chauhan@hops.healthcare',
    mobile: '7600165030',
  },
  {
    name: 'Hardik Thakkar',
    designation: '-',
    department: 'HR/Adm/Acc',
    location: 'Ahmedabad',
    email: 'hardik.thakkar@hops.healthcare',
    mobile: '9724325983',
  },
  {
    name: 'Hitesh Thakkar',
    designation: 'Junior Python Developer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'hitesh.thakkar@projectkmt.com',
    mobile: '9429874995',
  },
  {
    name: 'Jainish Prajapati',
    designation: 'Sr. Software Engineer',
    department: 'Dev - Mobile App',
    location: 'Ahmedabad',
    email: 'jainish.prajapati@projectkmt.com',
    mobile: '9724994708',
  },
  {
    name: 'Janki Joshi',
    designation: 'Quality Analyst',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'janki.joshi@projectkmt.com',
    mobile: '6356062020',
  },
  {
    name: 'Jayesh Chauhan',
    designation: 'Sr. Embedded Hardware Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'jayesh.chauhan@projectkmt.com',
    mobile: '8866716131',
  },
  {
    name: 'Jayesh Makwana',
    designation: 'Sr. Account Executive',
    department: 'HR/Adm/Acc',
    location: 'Ahmedabad',
    email: 'accounts@slktechlabs.com',
    mobile: '9978078111',
  },
  {
    name: 'Jayesh Patel',
    designation: 'Project Coordinator',
    department: 'HR/Adm/Acc',
    location: 'Ahmedabad',
    email: 'jayesh.patel@omagri.in',
    mobile: '9601098240',
  },
  {
    name: 'Jimish Shah',
    designation: 'Sr. Sales Manager',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'jimish.shah@projectkmt.com',
    mobile: '9924852484',
  },
  {
    name: 'Jinal Prajapati',
    designation: 'Android Software Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'jinal.prajapati@projectkmt.com',
    mobile: '9313756215',
  },
  {
    name: 'Kaksha Patel',
    designation: 'Python ML Engineer',
    department: 'Agri',
    location: 'Ahmedabad',
    email: 'kaksha.patel@omagri.in',
    mobile: '8758260201',
    workPhone: '8758260201',
  },
  {
    name: 'Kamlesh Prajapati',
    designation: 'Technical Engineering Manager',
    department: 'Dev',
    location: 'Ahmedabad',
    email: 'kamlesh.prajapati@hops.healthcare',
    mobile: '9173358049',
  },
  {
    name: 'Kartik Makawana',
    designation: 'Accounts Executive',
    department: 'HR/Adm/Acc',
    location: 'Ahmedabad',
    email: 'accounts@projectkmt.com',
    mobile: '7201051057',
  },
  {
    name: 'Kaushikkumar Chaudhary',
    designation: 'Jr. MERN Stack Developer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'kaushikbchaudhary@outlook.com',
    mobile: '9427565176',
  },
  {
    name: 'Kavita Rajendra Prasad',
    designation: 'ECG Technician - Trainee',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'kavita.prajapati@projectkmt.com',
    mobile: '9219481288',
  },
  {
    name: 'Kripa Vivek Patel',
    designation: 'Director',
    department: 'Management',
    location: 'Ahmedabad',
    email: 'patelkripa89@gmail.com',
  },
  {
    name: 'Krupa Gohel',
    designation: 'Jr. Medical Device QA',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'krupa.gohel@projectkmt.com',
    mobile: '9638533388',
  },
  {
    name: 'Mahendrabhai Parmar',
    designation: 'Jr. Patient Service Representative',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'mahendra.parmar@projectkmt.com',
    mobile: '9574424748',
  },
  {
    name: 'Maitri Chibhadia',
    designation: 'Jr. Patient Service Representative',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'maitri.chibhadia@projectkmt.com',
    mobile: '9316376065',
    workPhone: '9316376065',
  },
  {
    name: 'MohammadTufel Jerawala',
    designation: 'MERN Stack Developer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'mohammadtufel.jerawala@projectkmt.com',
    mobile: '9316108363',
    workPhone: '9316108363',
  },
  {
    name: 'Naja Shiyal',
    designation: 'Lab Technician',
    department: 'DASK',
    location: 'Lothpur',
    email: 'najashiyal143@gmail.com',
    mobile: '8511301445',
  },
  {
    name: 'Nayan Makwana',
    designation: 'DevOps Engineer',
    department: 'System Admin / DevOps',
    location: 'Ahmedabad',
    email: 'nayan.makwana@projectkmt.com',
    mobile: '9104232550',
    workPhone: '9104232550',
  },
  {
    name: 'Nisha Baraiya',
    designation: 'Staff Nurse',
    department: 'DASK',
    location: 'Lothpur',
    email: 'nishubaraiya1307@gmail.com',
    mobile: '8238119262',
  },
  {
    name: 'Nitinkumar Prajapati',
    designation: 'Technology Head',
    department: 'Agri',
    location: 'Ahmedabad',
    email: 'nitin.prajapati@omagri.in',
    mobile: '9978269710',
  },
  {
    name: 'Paras Solanki',
    designation: 'Medical Officer',
    department: 'DASK',
    location: 'Lothpur',
    email: 'parassolanki92@gmail.com',
    mobile: '9574272718',
    workPhone: '9574272718',
  },
  {
    name: 'Pitambarbhai Joshi',
    designation: 'Multi-Purpose Health Worker',
    department: 'DASK',
    location: 'Lothpur',
    email: 'joshipitambar873@gmail.com',
    mobile: '7359154727',
  },
  {
    name: 'Rajesh Parmar',
    designation: 'Medical Project Coordinator / Manager',
    department: 'HR/Adm/Acc',
    location: 'Ahmedabad',
    email: 'rajesh.parmar@hops.healthcare',
    mobile: '9924768833',
  },
  {
    name: 'Reema Joshi',
    designation: 'Program Head',
    department: 'Health Projects',
    location: 'Ahmedabad',
    email: 'reema.joshi@hops.healthcare',
    mobile: '7600174466',
  },
  {
    name: 'Rutvik Chauhan',
    designation: 'Node.js Developer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'rutvik.chauhan@projectkmt.com',
    mobile: '7984271856',
  },
  {
    name: 'Sadaf Dasadiya',
    designation: 'Sr. Product Coordinator & Regulatory Affairs',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'sadaf.dasadiya@projectkmt.com',
    mobile: '7600424369',
  },
  {
    name: 'Sandeepkumar Chhatrola',
    designation: 'Lead GIS Analyst',
    department: 'Agri',
    location: 'Ahmedabad',
    email: 'sandeep.chhatrola@omagri.in',
    mobile: '9727844384',
  },
  {
    name: 'Sanjana Mudaliar',
    designation: 'Jr. Data Science Analyst',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'sanjana.mudaliar@projectkmt.com',
    mobile: '8488802926',
  },
  {
    name: 'Saurabh Vyas',
    designation: 'Python ML Engineer',
    department: 'Agri',
    location: 'Ahmedabad',
    email: 'saurabh.vyas@omagri.in',
    mobile: '6354939708',
  },
  {
    name: 'Shivam Parashar',
    designation: 'Machine Learning Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'shivam.parashar@projectkmt.com',
    mobile: '7057977701',
  },
  {
    name: 'Shivam Thakkar',
    designation: 'Product Specialist',
    department: 'QA / Support',
    location: 'Ahmedabad',
    email: 'shivam.thakkar@hops.healthcare',
    mobile: '6353650342',
  },
  {
    name: 'Shruti Vadaliya',
    designation: 'Jr. Medical Device QA',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'shruti.vadaliya@projectkmt.com',
    mobile: '6356491909',
  },
  {
    name: 'Sonalben Jadav',
    designation: 'Pantry Manager',
    department: 'HR/Adm/Acc',
    location: 'Ahmedabad',
    email: 'sonal.jadav11588@gmail.com',
    mobile: '8128064352',
  },
  {
    name: 'Sunil Solanki',
    designation: 'X-Ray Technician',
    department: 'DASK',
    location: 'Lothpur',
    email: 'sunilusolanki@gmail.com',
    mobile: '9228711915',
  },
  {
    name: 'Tasneem Zoeb Mankda',
    designation: 'HR Generalist',
    department: 'HR/Adm/Acc',
    location: 'Ahmedabad',
    email: 'hr@projectkmt.com',
    mobile: '9157522807',
  },
  {
    name: 'Ujebkhan Pathan',
    designation: 'DevOps Engineer / System Admin',
    department: 'System Admin / DevOps',
    location: 'Ahmedabad',
    email: 'ujeb.pathan@hops.healthcare',
    mobile: '7573823607',
    workPhone: '7573823607',
  },
  {
    name: 'Uppara Bharath Kumar',
    designation: 'Jr. Embedded Firmware Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'bharathkumar.uppara@projectkmt.com',
    mobile: '6304196506',
    workPhone: '6304196506',
  },
  {
    name: 'Viralkumar Lata',
    designation: 'Jr. Software Engineer',
    department: 'Agri',
    location: 'Ahmedabad',
    email: 'viral.lata@omagri.in',
    mobile: '9327237949',
  },
  {
    name: 'Vishal Joliya',
    designation: 'Pharmacist',
    department: 'DASK',
    location: 'Lothpur',
    email: 'joliyavishal1997@gmail.com',
    mobile: '7201030689',
  },
  {
    name: 'Vishalkumar Kotadiya',
    designation: 'Sr. Software Engineer',
    department: 'Agri',
    location: 'Ahmedabad',
    email: 'vishal.kotadiya@omagri.in',
    mobile: '9033016812',
  },
  {
    name: 'Vishva Adhyaru',
    designation: 'Jr. Patient Service Representative',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'vishva.adhyaru@projectkmt.com',
    mobile: '8980550518',
  },
  {
    name: 'Vivek Patel',
    designation: 'Director',
    department: 'Management',
    location: 'Ahmedabad',
    email: 'vivek@hops.healthcare',
    mobile: '9624067783',
  },
  {
    name: 'Vyom Sheth',
    designation: 'Jr. Production Engineer',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'vyom.sheth@projectkmt.com',
    mobile: '8401792481',
  },
  {
    name: 'YakshKumar Thakar',
    designation: 'AI Platform - Tech Lead',
    department: 'Medical Devices',
    location: 'Ahmedabad',
    email: 'yaksh.thakar@projectkmt.com',
    mobile: '9879861531',
  },
  {
    name: 'Yesha Prajapati',
    designation: 'Jr. Software Engineer',
    department: 'Agri',
    location: 'Ahmedabad',
    email: 'yesha.prajapati@omagri.in',
    mobile: '9054158789',
  },
  {
    name: 'Yuvraj Padvi',
    designation: 'Administrative Executive',
    department: 'HR/Adm/Acc',
    location: 'Ahmedabad',
    email: 'yuvraj.padvi@hops.healthcare',
  },
];

function splitName(fullName: string): ParsedName {
  const parts = fullName.trim().split(/\s+/);

  if (parts.length === 1) {
    return { firstName: parts[0], lastName: 'User' };
  }

  const [firstName, ...rest] = parts;
  const lastName = rest.pop() ?? 'User';
  const middleName = rest.length > 0 ? rest.join(' ') : undefined;

  return { firstName, middleName, lastName };
}

function sanitizePhone(rawPhone?: string): string | null {
  if (!rawPhone) {
    return null;
  }

  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) {
    return null;
  }

  const lastTen = digits.slice(-10);

  if (lastTen.length !== 10) {
    return null;
  }

  return lastTen;
}

async function upsertUsers(): Promise<void> {
  let created = 0;
  let skippedExisting = 0;
  let skippedMissingPhone = 0;

  for (const user of rawUsers) {
    const email = user.email.trim().toLowerCase();
    const mobile = sanitizePhone(user.mobile);
    const workPhone = sanitizePhone(user.workPhone);
    const contact = mobile ?? workPhone;

    if (!contact) {
      console.log(`[skip] ${email} missing valid phone number. Provide a mobile or work phone to create this account.`);
      skippedMissingPhone += 1;
      continue;
    }

    const name = splitName(user.name);

    const existing = await User.findOne({
      $or: [{ emailId: email }, { contact }],
    });

    if (existing) {
      console.log(`[skip] ${email} already exists (id: ${existing.id}).`);
      skippedExisting += 1;
      continue;
    }

    await User.create({
      ...name,
      emailId: email,
      contact,
      countryCode: DEFAULT_COUNTRY_CODE,
      organization: user.department || 'Unknown',
      password: contact,
      isPasswordTemporary: true,
      isVerified: true,
    });

    const phoneSource = mobile ? 'mobile' : 'work phone';
    console.log(`[create] ${email} inserted (phone source: ${phoneSource}).`);
    created += 1;
  }

  console.log(
    `\nCompleted. Created ${created} users, skipped ${skippedExisting} existing users, skipped ${skippedMissingPhone} users without phone numbers.`,
  );
}

async function main(): Promise<void> {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is not defined. Add it to your environment or .env file.');
    process.exit(1);
  }

  try {
    await connectToMongo();
    await upsertUsers();
  } catch (error) {
    console.error('Failed to seed test users:', (error as Error).message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

main().catch((error) => {
  console.error('Unhandled error while seeding test users:', error);
  process.exit(1);
});
