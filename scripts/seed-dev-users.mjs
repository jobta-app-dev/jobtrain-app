import { createClient } from "@supabase/supabase-js";

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
};

const supabase = createClient(
  required("NEXT_PUBLIC_SUPABASE_URL"),
  required("SUPABASE_SERVICE_ROLE_KEY"),
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const password = required("JOBTRAIN_SEED_PASSWORD");

const unwrap = async (request) => {
  const { data, error } = await request;
  if (error) throw error;
  return data;
};

const major = await unwrap(
  supabase.from("majors").select("id").eq("name", "JobTrain Development").single(),
);
const [classA, classB] = await Promise.all([
  unwrap(
    supabase.from("classes").select("id").eq("major_id", major.id).eq("name", "Development Class A").single(),
  ),
  unwrap(
    supabase.from("classes").select("id").eq("major_id", major.id).eq("name", "Development Class B").single(),
  ),
]);
const workshop = await unwrap(
  supabase.from("workshops").select("id").eq("name", "Development Workshop").single(),
);
await unwrap(
  supabase.from("training_periods").select("id").eq("name", "Development Training Period").eq("is_active", true).single(),
);

const listedUsers = await unwrap(supabase.auth.admin.listUsers({ page: 1, perPage: 1000 }));
const users = new Map(listedUsers.users.map((user) => [user.email.toLowerCase(), user]));

const accounts = [
  { email: "admin@mail.com", name: "Development Admin", role: "admin" },
  { email: "teacher1@mail.com", name: "Development Teacher A", role: "teacher", classId: classA.id },
  { email: "teacher2@mail.com", name: "Development Teacher B", role: "teacher", classId: classB.id },
  { email: "student1@mail.com", name: "Development Student A", role: "student", classId: classA.id },
  { email: "student2@mail.com", name: "Development Student B", role: "student", classId: classB.id },
  { email: "mentor1@mail.com", name: "Development Mentor A", role: "mentor", workshopId: workshop.id },
  { email: "mentor2@mail.com", name: "Development Mentor B", role: "mentor" },
];

const profiles = new Map();

for (const account of accounts) {
  let user = users.get(account.email);
  if (!user) {
    const userMetadata = {
      name: account.name,
      account_type: "student",
      class_id: account.classId ?? classA.id,
      workshop_id: workshop.id,
      // Lets a rerun safely finish role promotion if seeding stops midway.
      jobtrain_seed_role: account.role,
    };

    user = await unwrap(
      supabase.auth.admin.createUser({
        email: account.email,
        password,
        email_confirm: true,
        user_metadata: userMetadata,
      }),
    ).then((result) => result.user);
    users.set(account.email, user);
    console.log(`Created ${account.email}`);
  } else {
    console.log(`Skipped existing ${account.email}; password unchanged`);
  }

  if (account.role !== "student" && user.app_metadata?.jobtrain_role !== account.role) {
    if (user.user_metadata?.jobtrain_seed_role !== account.role) {
      throw new Error(`${account.email} is missing the development seed marker; refusing to change its role`);
    }
    user = await unwrap(
      supabase.auth.admin.updateUserById(user.id, {
        app_metadata: { ...user.app_metadata, jobtrain_role: account.role },
      }),
    ).then((result) => result.user);
    users.set(account.email, user);
  }

  let profile = await unwrap(
    supabase.from("profiles").select("id, role, status, deleted").eq("id", user.id).maybeSingle(),
  );
  if (!profile) {
    profile = await unwrap(
      supabase.from("profiles").insert({
        id: user.id,
        name: account.name,
        email: account.email,
        role: account.role,
        status: "active",
        ...(account.role === "student" ? { class_id: account.classId, workshop_id: workshop.id } : {}),
      }).select("id, role, status, deleted").single(),
    );
  }
  if (profile.role === "student" && account.role !== "student") {
    if (user.user_metadata?.jobtrain_seed_role !== account.role) {
      throw new Error(`${account.email} has a student profile without the development seed marker`);
    }
    profile = await unwrap(
      supabase.from("profiles").update({ role: account.role, class_id: null, workshop_id: null })
        .eq("id", user.id).select("id, role, status, deleted").single(),
    );
  }
  if (profile.role !== account.role || profile.status !== "active" || profile.deleted) {
    throw new Error(`${account.email} has a profile that does not match the seed role/status`);
  }
  profiles.set(account.email, profile);

  if (account.role === "student") {
    await unwrap(
      supabase.from("profiles").update({ class_id: account.classId, workshop_id: workshop.id }).eq("id", user.id),
    );
  }
}

for (const [email, classId] of [["teacher1@mail.com", classA.id], ["teacher2@mail.com", classB.id]]) {
  await unwrap(
    supabase.from("class_teachers").upsert(
      { class_id: classId, teacher_id: users.get(email).id },
      { onConflict: "class_id,teacher_id" },
    ),
  );
}

await unwrap(
  supabase.from("workshops").update({ mentor_id: users.get("mentor1@mail.com").id }).eq("id", workshop.id),
);
await unwrap(
  supabase.from("profiles").update({ workshop_id: null }).eq("id", users.get("mentor2@mail.com").id),
);

for (const account of accounts) {
  const user = users.get(account.email);
  const profile = await unwrap(
    supabase.from("profiles").select("id, role, status, deleted, class_id, workshop_id").eq("id", user.id).single(),
  );
  if (profile.role !== account.role || profile.status !== "active" || profile.deleted) {
    throw new Error(`Seed verification failed for ${account.email}`);
  }
  if (account.role !== "student" && user.app_metadata?.jobtrain_role !== account.role) {
    throw new Error(`Auth role verification failed for ${account.email}`);
  }
  if (account.role === "student" && (profile.class_id !== account.classId || profile.workshop_id !== workshop.id)) {
    throw new Error(`Student placement verification failed for ${account.email}`);
  }
  if (account.role === "mentor") {
    const expectedWorkshop = account.email === "mentor1@mail.com" ? workshop.id : null;
    if (profile.workshop_id !== expectedWorkshop) {
      throw new Error(`Mentor placement verification failed for ${account.email}`);
    }
  }
}

const assignments = await unwrap(
  supabase.from("class_teachers").select("class_id, teacher_id").in("teacher_id", [
    users.get("teacher1@mail.com").id,
    users.get("teacher2@mail.com").id,
  ]),
);
if (
  !assignments.some((assignment) => assignment.class_id === classA.id && assignment.teacher_id === users.get("teacher1@mail.com").id)
  || !assignments.some((assignment) => assignment.class_id === classB.id && assignment.teacher_id === users.get("teacher2@mail.com").id)
) {
  throw new Error("Teacher assignment verification failed");
}

console.log("Development catalog, account, and assignment checks passed.");
