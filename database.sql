-- Create the empty database "gym_management" first, select it, then import this file.
CREATE TABLE users (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL CHECK (name<>''),
 email VARCHAR(120) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL,
 role ENUM('member','trainer','admin') NOT NULL DEFAULT 'member', phone VARCHAR(30), trainer_id INT,
 FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE SET NULL);
CREATE TABLE membership_plans (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(60) NOT NULL UNIQUE,
 price DECIMAL(8,2) NOT NULL CHECK (price>=0), duration_days INT NOT NULL CHECK (duration_days>0), description VARCHAR(255));
CREATE TABLE memberships (id INT AUTO_INCREMENT PRIMARY KEY, member_id INT NOT NULL, plan_id INT NOT NULL,
 start_date DATE NOT NULL, end_date DATE NOT NULL, CHECK (end_date>=start_date),
 FOREIGN KEY (member_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (plan_id) REFERENCES membership_plans(id));
CREATE TABLE payments (id INT AUTO_INCREMENT PRIMARY KEY, membership_id INT NOT NULL, amount DECIMAL(8,2) NOT NULL CHECK (amount>=0),
 paid_on DATE NOT NULL, FOREIGN KEY (membership_id) REFERENCES memberships(id) ON DELETE CASCADE);
CREATE TABLE exercises (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL UNIQUE, instructions TEXT);
CREATE TABLE workout_plans (id INT AUTO_INCREMENT PRIMARY KEY, trainer_id INT NOT NULL, title VARCHAR(100) NOT NULL, notes TEXT,
 FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE);
CREATE TABLE workout_plan_exercises (id INT AUTO_INCREMENT PRIMARY KEY, workout_plan_id INT NOT NULL, exercise_id INT NOT NULL,
 sets INT NOT NULL CHECK (sets>0), reps INT NOT NULL CHECK (reps>0),
 FOREIGN KEY (workout_plan_id) REFERENCES workout_plans(id) ON DELETE CASCADE, FOREIGN KEY (exercise_id) REFERENCES exercises(id));
CREATE TABLE workout_assignments (id INT AUTO_INCREMENT PRIMARY KEY, workout_plan_id INT NOT NULL, member_id INT NOT NULL,
 UNIQUE (workout_plan_id, member_id),
 FOREIGN KEY (workout_plan_id) REFERENCES workout_plans(id) ON DELETE CASCADE, FOREIGN KEY (member_id) REFERENCES users(id) ON DELETE CASCADE);
CREATE TABLE workout_logs (id INT AUTO_INCREMENT PRIMARY KEY, assignment_id INT NOT NULL, done_on DATE NOT NULL,
 FOREIGN KEY (assignment_id) REFERENCES workout_assignments(id) ON DELETE CASCADE);
CREATE TABLE progress (id INT AUTO_INCREMENT PRIMARY KEY, member_id INT NOT NULL, weight_kg DECIMAL(5,1) NOT NULL CHECK (weight_kg>0),
 recorded_on DATE NOT NULL, note VARCHAR(255), FOREIGN KEY (member_id) REFERENCES users(id) ON DELETE CASCADE);
CREATE TABLE training_sessions (id INT AUTO_INCREMENT PRIMARY KEY, member_id INT NOT NULL, trainer_id INT NOT NULL,
 starts_at DATETIME NOT NULL, status ENUM('Pending','Accepted','Rejected') NOT NULL DEFAULT 'Pending',
 FOREIGN KEY (member_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY (trainer_id) REFERENCES users(id) ON DELETE CASCADE);
INSERT INTO membership_plans (name,price,duration_days,description) VALUES
 ('Monthly',35,30,'Full gym access'),('Quarterly',90,90,'Save on three months'),('Yearly',320,365,'Best value');
INSERT INTO exercises (name,instructions) VALUES
 ('Squat','Keep your back straight and push through your heels.'),
 ('Bench press','Lower the bar to mid chest, then press up.'),
 ('Deadlift','Keep the bar close and lift with hips and legs.'),
 ('Plank','Hold a straight line from head to heels.');
