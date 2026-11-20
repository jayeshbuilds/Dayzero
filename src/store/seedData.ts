import { v4 as uuid } from "uuid";
import type { DSATopic, CloudModule, Project } from "../types";

export function getDefaultDSATopics(): DSATopic[] {
  const topics = [
    { name: "Arrays", totalProblems: 30, weekday: "Monday" },
    { name: "Strings", totalProblems: 25, weekday: "Tuesday" },
    { name: "Binary Search", totalProblems: 20, weekday: "Wednesday" },
    { name: "Recursion", totalProblems: 20, weekday: "Thursday" },
    { name: "Backtracking", totalProblems: 15 },
    { name: "Linked Lists", totalProblems: 20, weekday: "Friday" },
    { name: "Stack and Queue", totalProblems: 20 },
    { name: "Trees and BST", totalProblems: 25 },
    { name: "Graphs", totalProblems: 25 },
    { name: "Dynamic Programming", totalProblems: 30 },
  ];

  return topics.map((t) => ({
    id: uuid(),
    ...t,
    solvedProblems: 0,
  }));
}

export function getDefaultCloudModules(): CloudModule[] {
  const modules = [
    { week: 1, title: "Linux Fundamentals", difficulty: "beginner" as const },
    { week: 1, title: "Networking Basics", difficulty: "beginner" as const },
    { week: 1, title: "AWS IAM", difficulty: "beginner" as const },
    {
      week: 1,
      title: "EC2 (Elastic Compute Cloud)",
      difficulty: "beginner" as const,
    },
    {
      week: 2,
      title: "S3 (Simple Storage Service)",
      difficulty: "beginner" as const,
    },
    {
      week: 2,
      title: "VPC (Virtual Private Cloud)",
      difficulty: "intermediate" as const,
    },
    { week: 2, title: "Security Groups", difficulty: "intermediate" as const },
    { week: 3, title: "Docker", difficulty: "intermediate" as const },
    { week: 3, title: "Terraform", difficulty: "intermediate" as const },
    {
      week: 3,
      title: "Infrastructure as Code",
      difficulty: "intermediate" as const,
    },
    { week: 4, title: "GitHub Actions", difficulty: "advanced" as const },
    { week: 4, title: "CI/CD Pipelines", difficulty: "advanced" as const },
    {
      week: 4,
      title: "Application Deployment",
      difficulty: "advanced" as const,
    },
  ];

  return modules.map((m) => ({
    id: uuid(),
    ...m,
    completed: false,
    notes: "",
    resourceLinks: [],
    labCompleted: false,
    timeSpent: 0,
  }));
}

export function getDefaultProject(): Project {
  return {
    id: uuid(),
    name: "Cloud-Hosted Task Management System",
    description: "Full-stack task management app deployed on AWS with CI/CD",
    techStack: [
      "Java",
      "Spring Boot",
      "MySQL",
      "Docker",
      "AWS EC2",
      "AWS S3",
      "Terraform",
      "GitHub Actions",
    ],
    createdAt: new Date().toISOString(),
    milestones: [
      { id: uuid(), title: "Project setup", completed: false, progress: 0 },
      { id: uuid(), title: "Database design", completed: false, progress: 0 },
      {
        id: uuid(),
        title: "REST API development",
        completed: false,
        progress: 0,
      },
      {
        id: uuid(),
        title: "JWT authentication",
        completed: false,
        progress: 0,
      },
      {
        id: uuid(),
        title: "Docker integration",
        completed: false,
        progress: 0,
      },
      { id: uuid(), title: "AWS deployment", completed: false, progress: 0 },
      {
        id: uuid(),
        title: "Terraform automation",
        completed: false,
        progress: 0,
      },
      { id: uuid(), title: "CI/CD pipeline", completed: false, progress: 0 },
      {
        id: uuid(),
        title: "Documentation and GitHub README",
        completed: false,
        progress: 0,
      },
    ],
  };
}
